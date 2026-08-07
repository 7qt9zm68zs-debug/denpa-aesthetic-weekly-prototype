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
  const [issue, board] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "reference-board.json"))
  ]);
  await mkdir(outputDir, { recursive: true });
  const refs = board.references.map((reference, index) => `<article>
    <p class="index">0${index + 1} / ${escapeHtml(reference.responsibility)}</p>
    <h2>${escapeHtml(reference.publication)}</h2>
    <p>${escapeHtml(reference.designTeam)}</p>
    <p><b>查看：</b>${escapeHtml(reference.viewedPages)}</p>
    <h3>只提取</h3><ul>${reference.extractedPrinciples.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    <h3>不复制</h3><ul>${reference.doNotCopy.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    <a href="${escapeHtml(reference.source)}">官方来源</a>
  </article>`).join("");
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Design Reference Board</title><style>
  body{margin:0;padding:32px;background:#f2f0e9;color:#151515;font-family:Arial,"Microsoft YaHei",sans-serif;line-height:1.55}header{max-width:760px;margin-bottom:70px}h1{font:700 54px/1 Georgia,serif}main{display:grid;grid-template-columns:repeat(12,1fr);gap:24px}article{grid-column:span 6;border-top:2px solid;padding-top:14px;margin-bottom:50px}article:nth-child(3n){grid-column:3/span 8}.index{font:12px Consolas,monospace}h2{font:700 34px/1.05 Georgia,serif}h3{font-size:13px;text-transform:uppercase;margin-top:28px}a{color:inherit}@media(max-width:700px){body{padding:18px}h1{font-size:38px}main{display:block}}
  </style></head><body><header><p>REFERENCE BOARD / 与正文案例分离</p><h1>${escapeHtml(issue.title)}<br>${escapeHtml(issue.theme)}</h1><p>${escapeHtml(board.selectionPrinciple)}</p></header><main>${refs || "<p>COMPONENT SYSTEM TEST：不承担编辑设计验收。</p>"}</main></body></html>`;
  await writeFile(resolve(outputDir, "reference-board.html"), html);
  console.log(`Reference board built: ${resolve(outputDir, "reference-board.html")}`);
} catch (error) { fail(error); }
