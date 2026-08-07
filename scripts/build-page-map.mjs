import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";

function outputArg() {
  const index = process.argv.indexOf("--output");
  return index >= 0 && process.argv[index + 1] ? resolve(process.argv[index + 1]) : undefined;
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

try {
  const issueDir = issueArg();
  const outputDir = outputArg() ?? issueDir;
  const [issue, plan] = await Promise.all([json(resolve(issueDir, "issue.json")), json(resolve(issueDir, "layout-plan.json"))]);
  await mkdir(outputDir, { recursive: true });
  const rows = plan.segments.map((segment, index) => `<article class="${segment.density}">
    <span>${String(index + 1).padStart(2, "0")}</span><h2>${escapeHtml(segment.id)}</h2><p>${escapeHtml(segment.contentDuty)}</p>
    <dl><dt>密度</dt><dd>${segment.density}</dd><dt>图像</dt><dd>${segment.imageCount} / ${escapeHtml(segment.imageRoles.join(", "))}</dd><dt>版式</dt><dd>${escapeHtml(segment.layoutType)}</dd><dt>桌面</dt><dd>${escapeHtml(segment.desktopLayout)}</dd><dt>手机</dt><dd>${escapeHtml(segment.mobileLayout)}</dd><dt>转折</dt><dd>${escapeHtml(segment.transitionToNext)}</dd></dl>
  </article>`).join("");
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page Map</title><style>
  body{margin:0;background:#ecebe4;color:#181818;font-family:Arial,"Microsoft YaHei",sans-serif}header{padding:36px;position:sticky;top:0;background:#ecebe4;border-bottom:1px solid;z-index:2}header h1{margin:0;font-size:36px}main{display:grid;grid-template-columns:repeat(12,1fr)}article{grid-column:span 6;padding:32px;border-right:1px solid;border-bottom:1px solid;min-height:330px}article.silence{grid-column:span 4;background:#f8f7f2}article.high,article.peak{grid-column:span 8;background:#181818;color:#ecebe4}article>span{font:12px Consolas,monospace}h2{font-size:32px}dl{display:grid;grid-template-columns:80px 1fr;gap:6px 12px;font-size:13px}dt{font-weight:700}@media(max-width:700px){header{position:static}main{display:block}article{min-height:0}}
  </style></head><body><header><p>PAGE MAP / 构建前版面门禁</p><h1>${escapeHtml(issue.title)} · ${escapeHtml(issue.theme)}</h1></header><main>${rows}</main></body></html>`;
  await writeFile(resolve(outputDir, "page-map.html"), html);
  console.log(`Page map built: ${resolve(outputDir, "page-map.html")}`);
} catch (error) { fail(error); }
