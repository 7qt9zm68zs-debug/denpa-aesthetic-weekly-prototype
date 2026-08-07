import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { issueArg, json, fail } from "./common.mjs";
import { isFormalIssue, readWorkflowState, assertWorkflowStatus } from "./phase-gate.mjs";

function requireGate(script, issueDir) {
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, script), "--issue", issueDir], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${script} blocked prototype generation\n${result.stdout}\n${result.stderr}`);
}

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  assertWorkflowStatus(await readWorkflowState(issueDir), "preparing-prototype", issueDir);
  if (isFormalIssue(issue)) for (const script of ["validate-research-routes.mjs", "check-medium-distribution.mjs"]) requireGate(script, issueDir);
  const [research, manifest, plan, evidence] = await Promise.all([
    json(resolve(issueDir, "design-research-package.json")),
    json(resolve(issueDir, "asset-manifest.json")),
    json(resolve(issueDir, "layout-plan.json")),
    json(resolve(issueDir, "evidence-records.json"))
  ]);
  const state = await readWorkflowState(issueDir);
  const selected = research.packages.find((item) => item.id === state.selectedDesignPackageId);
  if (!selected) throw new Error(`selected design package is missing: ${state.selectedDesignPackageId}`);
  const formal = manifest.assets.filter((asset) => asset.status === "formal");
  if (formal.length < 8 || formal.length > 12) throw new Error("design execution requires 8-12 formal Assets");
  const hero = formal[0];
  const evidenceByAsset = new Map(evidence.records.map((record) => [record.assetId, record]));
  const groups = [...new Map(formal.map((asset) => [asset.workId, formal.filter((item) => item.workId === asset.workId)])).values()].map((assets, index) => index === 0 ? assets.slice(1) : assets).filter((assets) => assets.length);
  const sections = groups.map((assets, index) => { const lead = assets[0]; const records = assets.map((asset) => evidenceByAsset.get(asset.id)); return `<section class="entry"><figure class="group-images">${assets.map((asset) => `<img src="../${asset.webPath}" alt="${asset.alt}">`).join("")}</figure><div class="note"><small>${String(index + 1).padStart(2, "0")} / ${lead.workTitle}</small><h2>${lead.workTitle}</h2><p>${assets.map((asset) => asset.selectionRationale).join(" ")}</p><p>${records.map((record) => record?.observation ?? "The source image is bound to the recorded Work and evidence page.").join(" ")}</p><p class="source">${lead.creator} / ${lead.year} / ${lead.sourcePage}<br>${records.map((record) => record?.evidenceId).filter(Boolean).join(" / ")}</p></div></section>`; }).join("");
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${issue.theme}</title><style>:root{--ink:#171916;--paper:#e7e2d8}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif}header{min-height:92vh;display:grid;grid-template-columns:2fr 1fr;background:var(--ink);color:var(--paper)}header img{width:100%;height:100%;object-fit:cover}header div{padding:clamp(24px,5vw,72px);display:flex;flex-direction:column;justify-content:space-between}h1{font:400 clamp(48px,8vw,120px)/.9 Georgia,serif;max-width:7ch;margin:0}.entry{display:grid;grid-template-columns:2fr 1fr;align-items:start;border-bottom:1px solid var(--ink)}.entry:nth-child(odd){background:var(--ink);color:var(--paper)}.entry figure{margin:0}.group-images{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;align-content:start;background:currentColor}.group-images img{width:100%;height:auto;aspect-ratio:4/3;object-fit:cover}.note{padding:clamp(24px,5vw,72px);border-left:1px solid currentColor}.note h2{font:400 clamp(34px,5vw,72px)/.95 Georgia,serif;max-width:8ch}.source{font:12px ui-monospace,monospace;overflow-wrap:anywhere}@media(max-width:700px){header,.entry{display:block}header{min-height:auto}header img{height:58vh}.group-images{grid-template-columns:1fr}.note{border-left:0;border-top:1px solid currentColor}}</style><body><header><img src="../${hero.webPath}" alt="${hero.alt}"><div><small>DENPA / ISSUE ${issue.issueNumber}</small><h1>${issue.theme}</h1><p>${issue.proposition}</p></div></header>${sections}</body></html>`;
  await mkdir(resolve(issueDir, "prototype"), { recursive: true });
  await writeFile(resolve(issueDir, "prototype/index.html"), html);
  await writeFile(resolve(issueDir, "design-execution-package.json"), `${JSON.stringify({issueNumber:issue.issueNumber,designPackageId:selected.id,selectedMechanisms:selected.mechanisms.filter((m)=>m.decision==="adopt").map((m)=>m.name),themeFit:`The ${selected.structureProposal.signature} direction places each work before its explanation.`,assetStrategy:"Use one verified formal Asset per editorial entry; retain source page and evidence binding.",desktopDirection:selected.structureProposal.desktopDirection,mobileDirection:selected.structureProposal.mobileDirection,referenceDifferences:selected.nonCopyBoundaries,prototype:{entryPath:"prototype/index.html",desktopScreenshot:"prototype/desktop.png",mobileScreenshot:"prototype/mobile.png",assetIds:formal.slice(0,6).map((asset)=>asset.id),codeFiles:["prototype/index.html"]}},null,2)}\n`);
  console.log(`Design execution generated: ${selected.id}`);
} catch (error) { fail(error); }
