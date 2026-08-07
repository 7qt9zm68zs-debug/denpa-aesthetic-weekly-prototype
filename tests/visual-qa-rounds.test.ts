import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

test("Issue 000 performs two changed desktop and mobile QA rounds", { timeout: 60_000 }, async () => {
  const issueDir = await mkdtemp(resolve(tmpdir(), "denpa-issue-000-qa-"));
  const outputRoot = await mkdtemp(resolve(tmpdir(), "denpa-issue-000-output-"));
  const outputDir = resolve(outputRoot, "000-system-test");
  try {
    await mkdir(resolve(outputDir, "assets"), { recursive: true });
    const colors = ["#c94b3c", "#2f6f76", "#d9aa35"];
    const assets = [];
    for (let index = 0; index < colors.length; index++) {
      const id = `asset-${index + 1}`;
      const filename = `${id}.png`;
      await sharp({ create: { width: 900, height: 620, channels: 3, background: colors[index] } }).png().toFile(resolve(outputDir, "assets", filename));
      assets.push({ id, localPath: `assets/${filename}` });
    }
    const issue = { issueNumber: "000", issueMode: "system-test", slug: "qa-rounds", title: "两轮视觉验证", theme: "尺度与观看顺序", proposition: "用真实渲染验证桌面与手机的两轮修改。", palette: { primary: "#171717", secondary: "#f4f1e8" }, typography: { license: "system", source: "local" }, publicationMode: "private-study", sourceIds: [], createdAt: "2026-08-06T00:00:00Z" };
    const manifest = { issueNumber: "000", generatedAt: "2026-08-06T00:00:00Z", assets };
    const layout = { issueNumber: "000", readingOrder: ["cover", "sequence", "closing"], segments: [
      { id: "cover", assetIds: ["asset-1"] },
      { id: "sequence", assetIds: ["asset-2"] },
      { id: "closing", assetIds: ["asset-3"] }
    ] };
    await writeFile(resolve(issueDir, "issue.json"), `${JSON.stringify(issue)}\n`);
    await writeFile(resolve(issueDir, "asset-manifest.json"), `${JSON.stringify(manifest)}\n`);
    await writeFile(resolve(issueDir, "layout-plan.json"), `${JSON.stringify(layout)}\n`);
    const page = (round: number) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><link rel="stylesheet" href="styles.css"><title>两轮视觉验证</title></head><body><main><section data-segment-id="cover"><h1 data-reveal>尺度与观看顺序</h1><img src="assets/asset-1.png" alt="红色矩形图像"></section><section data-segment-id="sequence"><h2>第二段</h2><img src="assets/asset-2.png" alt="蓝绿色矩形图像"></section><section data-segment-id="closing"><h2>结尾</h2><img src="assets/asset-3.png" alt="黄色矩形图像"></section></main><footer>第 ${round} 轮</footer></body></html>`;
    const css = (round: number) => `*{box-sizing:border-box}body{margin:0;background:#f4f1e8;color:#171717;font-family:Arial,sans-serif}main{display:block}section{min-height:95vh;padding:${round === 1 ? "24px" : "40px"};display:grid;align-content:center;gap:18px}h1,h2{margin:0}img{display:block;width:100%;height:68vh;object-fit:cover}[data-reveal]{opacity:1;transform:none}@media(max-width:600px){section{min-height:82vh;padding:18px}img{height:55vh}}@media(prefers-reduced-motion:reduce){[data-reveal]{opacity:1;transform:none}}`;
    await writeFile(resolve(outputDir, "index.html"), page(1));
    await writeFile(resolve(outputDir, "styles.css"), css(1));

    const run = () => spawnSync(process.execPath, [resolve("scripts/run-visual-qa.mjs"), "--issue", issueDir], { cwd: resolve("."), env: { ...process.env, DENPA_TEST_OUTPUT_ROOT: outputRoot }, encoding: "utf8" });
    const first = run();
    const firstReport = existsSync(resolve(issueDir, "qa-report.md")) ? await readFile(resolve(issueDir, "qa-report.md"), "utf8") : "";
    assert.equal(first.status, 0, `${first.stdout}\n${first.stderr}\n${firstReport}`);

    const revision = { issueNumber: "000", createdAt: "2026-08-06T00:00:00Z", problems: [{ problemId: "qa-001", location: "全页空间", evidence: "第一轮截图显示段落边距需要更清楚的节奏。", cause: "三个段落使用了相同且偏小的内边距。", requiredChange: "增加桌面段落间距并保留手机端紧凑节奏。", affectedAssets: ["asset-1", "asset-2", "asset-3"], expectedResult: "第二轮桌面阅读节奏更清楚且手机端不溢出。", priority: "high" }] };
    await writeFile(resolve(issueDir, "design-revision-plan.json"), `${JSON.stringify(revision)}\n`);
    await writeFile(resolve(outputDir, "index.html"), page(2));
    await writeFile(resolve(outputDir, "styles.css"), css(2));
    const second = run();
    const secondReport = existsSync(resolve(issueDir, "qa-report.md")) ? await readFile(resolve(issueDir, "qa-report.md"), "utf8") : "";
    assert.equal(second.status, 0, `${second.stdout}\n${second.stderr}\n${secondReport}`);

    const state = JSON.parse(await readFile(resolve(issueDir, "qa-run-state.json"), "utf8"));
    assert.equal(state.runs.length, 2);
    assert.notEqual(state.runs[0].bundleDigest, state.runs[1].bundleDigest);
    assert.equal(typeof state.runs[1].revisionPlanDigest, "string");
    for (const round of state.runs) {
      assert.equal(existsSync(round.desktopScreenshot), true);
      assert.equal(existsSync(round.mobileScreenshot), true);
    }
  } finally {
    await rm(issueDir, { recursive: true, force: true });
    await rm(outputRoot, { recursive: true, force: true });
  }
});
