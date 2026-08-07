import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, resolve, sep } from "node:path";
import { validateIssueBundle } from "../src/lib/validateIssue.ts";
import { fail, issueArg, json, skillRoot } from "./common.mjs";
import { writeReleaseManifest } from "./release-manifest.mjs";
import { readWorkflowState, assertWorkflowStatus, isFormalIssue } from "./phase-gate.mjs";
import { assertDistinctIssueOutput, issueOutput, isSystemTest, isEditorialPrototype } from "./issue-mode.mjs";

let generatedAssets;
const astroGenerated = resolve(skillRoot, ".astro");
try {
  const issueDir = issueArg();
  const [issue, art, sources, assetManifest] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "art-direction.json")),
    json(resolve(issueDir, "sources.json")),
    json(resolve(issueDir, "asset-manifest.json"))
  ]);
  if (isFormalIssue(issue)) assertWorkflowStatus(await readWorkflowState(issueDir), "approved-for-layout", issueDir);
  validateIssueBundle(issueDir, issue, art, sources, assetManifest);
  const assetCheck = spawnSync(process.execPath, [resolve(skillRoot, "scripts/check-assets.mjs"), "--issue", issueDir], {
    cwd: skillRoot,
    encoding: "utf8"
  });
  if (assetCheck.status !== 0) throw new Error(`素材检查失败\n${assetCheck.stdout}\n${assetCheck.stderr}`);
  const preparationScripts = isFormalIssue(issue)
    ? ["validate-design-package.mjs", "validate-aesthetic-evaluations.mjs", "validate-layout-plan.mjs", "check-medium-distribution.mjs"]
    : ["validate-reference-board.mjs", "validate-layout-plan.mjs", "check-medium-distribution.mjs"];
  for (const script of preparationScripts) {
    const result = spawnSync(process.execPath, [resolve(skillRoot, "scripts", script), "--issue", issueDir], { cwd: skillRoot, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`${script} 失败\n${result.stdout}\n${result.stderr}`);
  }

  const styleParts = ["reset.css", "tokens.css", "typography.css", "layouts.css", "motion.css", "print.css", "accessibility.css", "formal-publication.css"];
  const css = (await Promise.all(styleParts.map((name) => readFile(resolve(skillRoot, "src/styles", name), "utf8")))).join("\n");
  await writeFile(resolve(skillRoot, "public/styles.css"), css);

  generatedAssets = resolve(skillRoot, "public/generated/assets");
  const publicGenerated = resolve(skillRoot, "public/generated");
  if (!generatedAssets.startsWith(`${publicGenerated}${sep}`)) throw new Error("生成素材路径越界");
  await rm(generatedAssets, { recursive: true, force: true });
  await mkdir(generatedAssets, { recursive: true });
  await cp(resolve(issueDir, "assets"), generatedAssets, { recursive: true });

  const temp = resolve(skillRoot, ".build-issue");
  if (!temp.startsWith(skillRoot)) throw new Error("临时构建路径越界");
  await rm(temp, { recursive: true, force: true });
  const astroCli = resolve(skillRoot, "node_modules/astro/bin/astro.mjs");
  if (!existsSync(astroCli)) throw new Error("Astro 未安装，请先运行 npm ci");
  const result = spawnSync(process.execPath, [astroCli, "build", "--outDir", temp], {
    cwd: skillRoot,
    env: { ...process.env, DENPA_ISSUE_PATH: issueDir },
    encoding: "utf8"
  });
  if (result.status !== 0) throw new Error(`Astro 构建失败\n${result.stdout}\n${result.stderr}`);

  const destination = issueOutput(issue);
  const issuesRoot = destination.root;
  const outputDir = assertDistinctIssueOutput(issueDir, issue);
  if (!outputDir.startsWith(`${issuesRoot}${sep}`)) throw new Error("刊物输出路径越界");
  await rm(outputDir, { recursive: true, force: true });
  await Promise.all(["originals", "web", "thumbnails", "cover", "cases", "color", "type"].map((folder) => mkdir(resolve(outputDir, "assets", folder), { recursive: true })));

  let html = await readFile(resolve(temp, "index.html"), "utf8");
  html = html
    .replaceAll('href="/styles.css"', 'href="./styles.css"')
    .replaceAll('src="/motion.js"', 'src="./motion.js"')
    .replaceAll("/generated/assets/", "./assets/");
  await writeFile(resolve(outputDir, "index.html"), html);
  await cp(resolve(skillRoot, "public/styles.css"), resolve(outputDir, "styles.css"));
  await cp(resolve(skillRoot, "public/motion.js"), resolve(outputDir, "motion.js"));
  await cp(resolve(issueDir, "assets"), resolve(outputDir, "assets"), { recursive: true, force: true });

  const copyNames = [
    "issue.json",
    "sources.json",
    "art-direction.json",
    "asset-manifest.json",
    "layout-plan.json",
    "design-derivation.json",
    "research.md",
    "research-candidates.json"
  ];
  const optionalCopyNames = ["theme-meta.json", "works.json", "theme-novelty-audit.md", "diversity-audit.json", "diversity-audit.md"];
  const formalCopyNames = ["workflow-state.json", "curation-map.json", "visible-copy.json", "excerpt-source-map.json", "asset-aesthetic-evaluations.json", "pairwise-comparisons.json", "rejected-candidates.json", "replacement-search-log.json", "research-seed.json", "blind-research-state.json", "layout-diversity-audit.json", "asset-distinctness-audit.json", "editorial-density-audit.json"];
  const extraCopyNames = isFormalIssue(issue)
    ? [...optionalCopyNames, ...formalCopyNames]
    : optionalCopyNames.filter((candidate) => existsSync(resolve(issueDir, candidate)));
  for (const name of [...copyNames, ...extraCopyNames]) {
    const source = resolve(issueDir, name);
    if (!existsSync(source)) throw new Error(`缺少构建数据: ${name}`);
    await cp(source, resolve(outputDir, basename(source)));
  }
  const qaSource = resolve(issueDir, "qa-report.md");
  if (existsSync(qaSource)) await cp(qaSource, resolve(outputDir, "qa-report.md"));
  else await writeFile(resolve(outputDir, "qa-report.md"), "# QA Report\n\n尚未运行视觉 QA。\n");

  const presentationScripts = isFormalIssue(issue) ? ["build-page-map.mjs"] : ["build-reference-board.mjs", "build-page-map.mjs"];
  for (const script of presentationScripts) {
    const result = spawnSync(process.execPath, [resolve(skillRoot, "scripts", script), "--issue", issueDir, "--output", outputDir], { cwd: skillRoot, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`${script} 失败\n${result.stdout}\n${result.stderr}`);
  }
  await writeReleaseManifest(issueDir, outputDir, issue, {
    qaStatus: "pending",
    assetsVerified: true,
    fontLicensesVerified: Boolean(issue.typography?.license && issue.typography?.source),
    publisherNotes: "Local-only issue package. No deployment, remote synchronization, scheduling, domain configuration, or cache operation was performed."
  });

  const language = spawnSync(process.execPath, [resolve(skillRoot, "scripts/check-language.mjs"), "--issue", issueDir], {
    cwd: skillRoot,
    encoding: "utf8"
  });
  if (language.status !== 0) throw new Error(`Reader-facing language check failed\n${language.stdout}\n${language.stderr}`);
  const visibleCopy = spawnSync(process.execPath, [resolve(skillRoot, "scripts/check-visible-copy.mjs"), "--issue", issueDir, "--output", outputDir], { cwd: skillRoot, encoding: "utf8" });
  if (visibleCopy.status !== 0) throw new Error(`Visible-copy provenance failed\n${visibleCopy.stdout}\n${visibleCopy.stderr}`);

  await rm(temp, { recursive: true, force: true });
  await rm(generatedAssets, { recursive: true, force: true });
  await rm(astroGenerated, { recursive: true, force: true });
  console.log(`Issue built: ${outputDir}`);
} catch (error) {
  if (generatedAssets) await rm(generatedAssets, { recursive: true, force: true }).catch(() => {});
  await rm(astroGenerated, { recursive: true, force: true }).catch(() => {});
  fail(error);
}
