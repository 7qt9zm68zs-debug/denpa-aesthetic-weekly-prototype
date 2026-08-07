import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import revisionSchema from "../schemas/design-revision-plan.schema.json" with { type: "json" };
import { fail, issueArg, json, skillRoot } from "./common.mjs";
import { staticServer } from "./server-lib.mjs";
import { launchBrowser } from "./launch-browser.mjs";
import { writeReleaseManifest } from "./release-manifest.mjs";
import { screenshotColorMetrics } from "./color-metrics.mjs";
import { isFormalIssue } from "./phase-gate.mjs";
import { isSystemTest } from "./issue-mode.mjs";
import { issueOutput } from "./issue-mode.mjs";

function assetSuffix(path) {
  return String(path ?? "").replaceAll("\\", "/").replace(/^assets\//, "");
}

try {
  const issueDir = issueArg();
  const [issue, manifest, layoutPlan] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "asset-manifest.json")),
    json(resolve(issueDir, "layout-plan.json"))
  ]);
  const formal = isFormalIssue(issue) || isSystemTest(issue);
  const destination = issueOutput(issue);
  const outputName = destination.name;
  const outputDir = resolve(destination.root, outputName);
  const reviewDir = resolve(issueDir, "qa");
  await mkdir(reviewDir, { recursive: true });

  const bundleHash = createHash("sha256");
  for (const path of [resolve(outputDir, "index.html"), resolve(outputDir, "styles.css"), resolve(issueDir, "asset-manifest.json"), resolve(issueDir, "layout-plan.json")]) {
    bundleHash.update(path);
    bundleHash.update(await readFile(path));
  }
  const bundleDigest = bundleHash.digest("hex");

  const runStatePath = resolve(issueDir, "qa-run-state.json");
  let runState = { issueNumber: issue.issueNumber, runs: [] };
  if (existsSync(runStatePath)) runState = JSON.parse(await readFile(runStatePath, "utf8"));
  const runNumber = runState.runs.length + 1;
  if (runNumber > 3) throw new Error("A formal issue supports at most three main QA rounds");
  if (runNumber > 1 && runState.runs.at(-1)?.bundleDigest === bundleDigest) throw new Error("The page bundle has not changed since the previous QA round");
  let revisionPlanDigest = null;
  if (formal && runNumber > 1) {
    const revisionPath = resolve(issueDir, "design-revision-plan.json");
    if (!existsSync(revisionPath)) throw new Error("第二轮 QA 前必须提供 design-revision-plan.json");
    const revisionBytes = await readFile(revisionPath);
    const revision = JSON.parse(revisionBytes.toString("utf8"));
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validateRevision = ajv.compile(revisionSchema);
    if (!validateRevision(revision)) throw new Error(`design-revision-plan 无效：${ajv.errorsText(validateRevision.errors)}`);
    if (revision.issueNumber !== issue.issueNumber) throw new Error("design-revision-plan 的期号与当前期不一致");
    revisionPlanDigest = createHash("sha256").update(revisionBytes).digest("hex");
  }

  const server = await staticServer(outputDir, 4179);
  const { browser, label } = await launchBrowser();
  const results = [];
  let failed = false;

  try {
    for (const view of [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const errors = [];
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("http://127.0.0.1:4179", { waitUntil: "networkidle" });

      await page.evaluate(async () => {
        const step = Math.max(320, Math.floor(innerHeight * 0.75));
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          scrollTo(0, y);
          await new Promise((done) => setTimeout(done, 30));
        }
        await Promise.all([...document.images].map(async (image) => {
          if (!image.complete) await new Promise((done) => image.addEventListener("load", done, { once: true }));
          if (typeof image.decode === "function") await image.decode().catch(() => {});
        }));
        scrollTo(0, 0);
      });

      const metrics = await page.evaluate(() => {
        const rect = (element) => {
          const value = element.getBoundingClientRect();
          return { top: value.top + scrollY, bottom: value.bottom + scrollY, width: value.width, height: value.height, area: value.width * value.height };
        };
        const images = [...document.images].map((image) => ({ alt: image.alt, src: image.currentSrc || image.src, complete: image.complete, naturalWidth: image.naturalWidth, rect: rect(image) }));
        const pageHeight = document.documentElement.scrollHeight;
        const pageArea = document.documentElement.clientWidth * pageHeight;
        const sections = [...document.querySelectorAll("[data-segment-id]")].map((section) => {
          const sectionRect = rect(section);
          const contentArea = [...section.querySelectorAll("img,p,h1,h2,h3,blockquote,figcaption")].reduce((sum, item) => sum + rect(item).area, 0);
          return { id: section.getAttribute("data-segment-id") || "", imageSources: [...section.querySelectorAll("img")].map((image) => image.currentSrc || image.src), height: sectionRect.height, occupancy: Math.min(1, contentArea / Math.max(1, sectionRect.area)) };
        });
        const intervals = [...document.querySelectorAll("main img,main p,main h1,main h2,main h3,main blockquote,main figcaption")].map(rect).filter((item) => item.height > 0).sort((a, b) => a.top - b.top);
        let cursor = 0, maxBlankGap = 0;
        for (const item of intervals) { maxBlankGap = Math.max(maxBlankGap, item.top - cursor); cursor = Math.max(cursor, item.bottom); }
        maxBlankGap = Math.max(maxBlankGap, pageHeight - cursor);
        const orderedImages = [...images].sort((a, b) => a.rect.top - b.rect.top || a.rect.width - b.rect.width);
        const rowTops = orderedImages.map((image) => Math.round(image.rect.top / 8) * 8);
        const multiColumnRows = rowTops.filter((top, index) => rowTops.indexOf(top) !== index).length;
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          pageHeight,
          imageCoverage: images.reduce((sum, image) => sum + image.rect.area, 0) / Math.max(1, pageArea),
          maxBlankGap,
          images,
          sections,
          multiColumnRows
        };
      });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const overflow = metrics.scrollWidth > metrics.clientWidth + 1;
      const brokenImages = metrics.images.filter((image) => !image.alt || !image.complete || image.naturalWidth === 0);
      const violations = axe.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
      const unexpectedImages = [];
      const renderedAssetIds = new Set();
      for (const image of metrics.images) {
        const url = new URL(image.src);
        if (url.origin !== "http://127.0.0.1:4179") { unexpectedImages.push(image.src); continue; }
        const path = decodeURIComponent(url.pathname).replace(/^\//, "");
        const asset = manifest.assets.find((item) => [item.webPath, item.localPath, item.thumbnailPath].filter(Boolean).some((candidate) => path.endsWith(assetSuffix(candidate))));
        if (asset) renderedAssetIds.add(asset.id); else unexpectedImages.push(image.src);
      }
      const missingAssetIds = formal ? manifest.assets.map((asset) => asset.id).filter((id) => !renderedAssetIds.has(id)) : [];
      const pageSegmentIds = new Set(metrics.sections.map((section) => section.id));
      const plannedSegmentIds = new Set(layoutPlan.segments.map((segment) => segment.id));
      const missingSegmentIds = formal ? [...plannedSegmentIds].filter((id) => !pageSegmentIds.has(id)) : [];
      const unexpectedSegmentIds = formal ? [...pageSegmentIds].filter((id) => !plannedSegmentIds.has(id)) : [];
      const misplacedAssets = [];
      if (formal) {
        for (const section of metrics.sections) {
          const planned = layoutPlan.segments.find((segment) => segment.id === section.id);
          if (!planned) continue;
          const actualIds = section.imageSources.map((source) => {
            const path = decodeURIComponent(new URL(source).pathname).replace(/^\//, "");
            return manifest.assets.find((asset) => [asset.webPath, asset.localPath, asset.thumbnailPath].filter(Boolean).some((candidate) => path.endsWith(assetSuffix(candidate))))?.id;
          }).filter(Boolean);
          const expectedIds = planned.assetIds ?? [];
          if (actualIds.length !== expectedIds.length || actualIds.some((id, index) => id !== expectedIds[index])) misplacedAssets.push({ segmentId: section.id, expectedIds, actualIds });
        }
      }
      const sparseSections = formal ? metrics.sections.filter((section) => {
        const planned = layoutPlan.segments.find((segment) => segment.id === section.id);
        return section.height > view.height * 1.15 && section.occupancy < 0.16 && !planned?.purposefulPause;
      }) : [];
      const screenshotPath = resolve(reviewDir, `round-${runNumber}-${view.name}-full.png`);
      const fullBuffer = await page.screenshot({ path: screenshotPath, fullPage: true });
      const screenshotDigest = createHash("sha256").update(fullBuffer).digest("hex");
      await page.screenshot({ path: resolve(outputDir, `preview-${view.name}.png`), fullPage: false });
      const color = await screenshotColorMetrics(fullBuffer);
      const lowCoverage = formal && metrics.imageCoverage < (view.name === "desktop" ? 0.2 : 0.18);
      const excessiveBlank = formal && metrics.maxBlankGap > view.height * 1.5;
      if (overflow || brokenImages.length || violations.length || errors.length || lowCoverage || excessiveBlank || (formal && (unexpectedImages.length || missingAssetIds.length || sparseSections.length || missingSegmentIds.length || unexpectedSegmentIds.length || misplacedAssets.length))) failed = true;
      results.push({ name: view.name, view, overflow, brokenImages, unexpectedImages, missingAssetIds, missingSegmentIds, unexpectedSegmentIds, misplacedAssets, sparseSections, violations: violations.map((item) => `${item.id}: ${item.help}`), errors, imageCoverage: Number(metrics.imageCoverage.toFixed(4)), maxBlankGap: Math.round(metrics.maxBlankGap), lowCoverage, excessiveBlank, multiColumnRows: metrics.multiColumnRows, color, screenshotPath, screenshotDigest });
      await context.close();
    }

    const reducedContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const reducedPage = await reducedContext.newPage();
    await reducedPage.goto("http://127.0.0.1:4179", { waitUntil: "networkidle" });
    const reduced = await reducedPage.evaluate(() => {
      const target = document.querySelector("[data-reveal]");
      const style = target ? getComputedStyle(target) : null;
      return { matches: matchMedia("(prefers-reduced-motion: reduce)").matches, opacity: style?.opacity, transform: style?.transform };
    });
    if (!reduced.matches || reduced.opacity !== "1" || (reduced.transform && reduced.transform !== "none")) failed = true;
    await reducedContext.close();
    results.push({ reducedMotion: reduced });
  } finally {
    await browser.close();
    await new Promise((done) => server.close(done));
  }

  const qaMetrics = { issueNumber: issue.issueNumber, runNumber, generatedAt: new Date().toISOString(), views: results.filter((result) => result.view), reducedMotion: results.find((result) => result.reducedMotion)?.reducedMotion };
  await writeFile(resolve(issueDir, "qa-metrics.json"), `${JSON.stringify(qaMetrics, null, 2)}\n`);
  await writeFile(resolve(outputDir, "qa-metrics.json"), `${JSON.stringify(qaMetrics, null, 2)}\n`);
  const desktopView = qaMetrics.views.find((view) => view.name === "desktop");
  const mobileView = qaMetrics.views.find((view) => view.name === "mobile");
  if (formal && desktopView?.multiColumnRows > 0 && mobileView?.multiColumnRows > 0) failed = true;
  runState.runs.push({
    runNumber,
    generatedAt: qaMetrics.generatedAt,
    bundleDigest,
    desktopScreenshot: desktopView?.screenshotPath,
    desktopScreenshotDigest: desktopView?.screenshotDigest,
    mobileScreenshot: mobileView?.screenshotPath,
    mobileScreenshotDigest: mobileView?.screenshotDigest,
    revisionPlanDigest
  });
  await writeFile(runStatePath, `${JSON.stringify(runState, null, 2)}\n`);

  const lines = ["# QA Report", "", `Date: ${new Date().toISOString()}`, "", `Issue: ${issue.title} / ${issue.theme}`, "", `Browser: Playwright via ${label}`, "", `Automated result: ${failed ? "FAIL" : "PASS"}`, "", `QA round: ${runNumber}`, "", "## Automated visual checks", ""];
  for (const result of results) {
    if (!result.view) continue;
    lines.push(`### ${result.name} ${result.view.width} x ${result.view.height}`, "");
    lines.push(`- Horizontal overflow: ${result.overflow ? "FAIL" : "PASS"}`);
    lines.push(`- Images and alt text: ${result.brokenImages.length ? `FAIL (${result.brokenImages.length})` : "PASS"}`);
    lines.push(`- Asset/DOM reconciliation: ${result.unexpectedImages.length || result.missingAssetIds.length ? "FAIL" : "PASS"}`);
    lines.push(`- Segment/plan reconciliation: ${result.missingSegmentIds.length || result.unexpectedSegmentIds.length || result.misplacedAssets.length ? "FAIL" : "PASS"}`);
    lines.push(`- Sparse sections: ${result.sparseSections.length ? `FAIL (${result.sparseSections.map((item) => item.id || "unnamed").join(", ")})` : "PASS"}`);
    lines.push(`- Image coverage: ${(result.imageCoverage * 100).toFixed(1)}%`);
    lines.push(`- Image coverage threshold: ${result.lowCoverage ? "FAIL" : "PASS"}`);
    lines.push(`- Maximum blank interval: ${result.maxBlankGap}px`);
    lines.push(`- Blank interval threshold: ${result.excessiveBlank ? "FAIL" : "PASS"}`);
    lines.push(`- Color: L σ ${result.color.lightnessStdDev}, chroma ${result.color.meanChroma}, hue bands ${result.color.activeHueBins}`);
    lines.push(`- Serious accessibility issues: ${result.violations.length ? `FAIL (${result.violations.join("; ")})` : "PASS"}`);
    lines.push(`- Console errors: ${result.errors.length ? `FAIL (${result.errors.join("; ")})` : "PASS"}`, "");
  }
  let manual = "## Manual screenshot review\n\n- Pending actual screenshot inspection.";
  try {
    const existing = await readFile(resolve(issueDir, "qa-report.md"), "utf8");
    const marker = existing.indexOf("## Manual screenshot review");
    if (marker >= 0) manual = existing.slice(marker).trimEnd();
  } catch {}
  const report = `${lines.join("\n")}\n${manual}\n`;
  await writeFile(resolve(outputDir, "qa-report.md"), report);
  await writeFile(resolve(issueDir, "qa-report.md"), report);

  let aestheticStatus = "skipped";
  if (formal && runNumber >= 2) {
    const reviewReady = existsSync(resolve(issueDir, "page-aesthetic-evaluation.json")) && existsSync(resolve(issueDir, "design-revision-plan.json"));
    if (reviewReady) {
      const audit = spawnSync(process.execPath, [resolve(skillRoot, "scripts/run-aesthetic-audit.mjs"), "--issue", issueDir, "--output", outputDir], { cwd: skillRoot, encoding: "utf8" });
      aestheticStatus = audit.status === 0 ? "pass" : "fail";
      if (audit.status !== 0) failed = true;
    } else {
      aestheticStatus = `pending after QA round ${runNumber}`;
    }
  }
  const qaStatus = failed ? "fail" : runNumber >= 2 && aestheticStatus === "pass" ? "pass" : "pending";
  await writeReleaseManifest(issueDir, outputDir, issue, { qaStatus, assetsVerified: true, fontLicensesVerified: Boolean(issue.typography?.license && issue.typography?.source), publisherNotes: `Local-only issue package with desktop/mobile QA. Aesthetic audit: ${aestheticStatus}.` });
  if (failed) throw new Error(`Visual QA failed; see ${resolve(outputDir, "qa-report.md")}`);
  console.log(`Visual QA round ${runNumber} completed: ${qaStatus}`);
} catch (error) { fail(error); }
