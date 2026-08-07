import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { loadManifest, localAssetPath } from "./asset-common.mjs";
import { readWorkflowState, isFormalIssue } from "./phase-gate.mjs";

function outputArg() {
  const index = process.argv.indexOf("--output");
  return index >= 0 && process.argv[index + 1] ? resolve(process.argv[index + 1]) : undefined;
}

const esc = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

try {
  const issueDir = issueArg();
  const outputDir = outputArg() ?? issueDir;
  const [issue, manifest] = await Promise.all([json(resolve(issueDir, "issue.json")), loadManifest(issueDir)]);
  if (isFormalIssue(issue)) {
    const state = await readWorkflowState(issueDir);
    if (!state.selectedThemeId) throw new Error("正式素材报告需要已确认主题");
    if (manifest.assets.length < 20 || manifest.assets.length > 30) throw new Error(`正式素材报告必须包含 20-30 张图片，当前 ${manifest.assets.length}`);
  }
  await mkdir(outputDir, { recursive: true });
  const items = manifest.assets.map((asset) => {
    const displayPath = asset.thumbnailPath ?? asset.webPath ?? asset.localPath;
    localAssetPath(issueDir, displayPath);
    const relativePath = resolve(outputDir) === resolve(issueDir) ? displayPath.replaceAll("\\", "/") : `./assets/${displayPath.replace(/^assets[\\/]/, "")}`.replaceAll("\\", "/");
    return `<figure data-asset-id="${esc(asset.id)}"><img src="${esc(relativePath)}" alt="${esc(asset.alt)}"><figcaption><b>${esc(asset.workTitle)}</b><span>${esc(asset.creator)} / ${esc(asset.year)} / ${esc(asset.field ?? asset.mediaType)}</span><span>${esc(asset.selectionRationale ?? "内部正式素材记录")}</span><span>${esc((asset.visualRelations ?? []).join(" / "))}</span><a href="${esc(asset.originalUrl)}">原始来源</a></figcaption></figure>`;
  }).join("");
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式素材内部报告</title><style>body{margin:0;padding:32px;background:#eef1ea;color:#172019;font-family:system-ui,sans-serif}h1{font-size:42px}main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}figure{margin:0}img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#dde1da}figcaption{display:grid;gap:5px;padding-top:8px;font-size:12px;line-height:1.5}a{color:inherit}@media(max-width:700px){body{padding:18px}main{grid-template-columns:repeat(2,minmax(0,1fr))}}</style></head><body><header><p>内部制作记录</p><h1>${esc(issue.title)} / ${esc(issue.theme)}</h1><p>本页记录自动筛选并验证的正式素材，不用于用户确认。</p></header><main>${items}</main></body></html>`;
  await writeFile(resolve(outputDir, "formal-assets-report.html"), html);
  console.log(`Formal asset report built: ${resolve(outputDir, "formal-assets-report.html")}`);
} catch (error) {
  fail(error);
}
