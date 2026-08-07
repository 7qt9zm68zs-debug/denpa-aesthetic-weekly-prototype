import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { spawnSync } from "node:child_process";
import schema from "../schemas/topic-proposals.schema.json" with { type: "json" };
import { fail, issueArg } from "./common.mjs";
import { createChallenge } from "./workflow-records.mjs";
import { requireBlindResearch } from "./research-seed.mjs";
import { withinIssue } from "./workflow-records.mjs";

function requireRouteConformance(issueDir) {
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, "validate-research-routes.mjs"), "--issue", issueDir], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`route conformance failed before topic proposals\n${result.stdout}\n${result.stderr}`);
}

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const list = (items) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;

try {
  const root = issueArg();
  const issue = JSON.parse(await readFile(resolve(root, "issue.json"), "utf8"));
  await requireBlindResearch(root, issue.issueNumber);
  requireRouteConformance(root);
  const [works, manifest, data, evidence] = await Promise.all([
    readFile(resolve(root, "work-records.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "asset-manifest.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "topic-proposals.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "evidence-records.json"), "utf8").then(JSON.parse)
  ]);
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(data)) throw new Error(`topic proposals are invalid: ${validate.errors?.map((error) => `${error.instancePath} ${error.message}`).join(", ")}`);
  const byWork = new Map(works.map((item) => [item.id, item]));
  const byAsset = new Map(manifest.assets.map((item) => [item.id, item]));
  const byEvidence = new Map(evidence.records.map((item) => [item.evidenceId, item]));
  const usedWorks = new Set(); const usedAssets = new Set();
  const sections = data.proposals.map((proposal, index) => {
    const figures = proposal.previewAssetIds.map((assetId) => {
      const asset = byAsset.get(assetId); const work = asset && byWork.get(asset.workId);
      if (!asset || !work || !existsSync(withinIssue(root, asset.localPath))) throw new Error(`proposal ${proposal.id} references unavailable Asset ${assetId}`);
      if (usedAssets.has(asset.id) || usedWorks.has(work.id)) throw new Error(`cross-direction reuse: ${work.id}/${asset.id}`);
      usedAssets.add(asset.id);
      return `<figure data-asset-id="${esc(asset.id)}" data-work-id="${esc(work.id)}"><img src="${esc(asset.localPath)}" alt="${esc(asset.alt ?? work.title)}"><figcaption><b>${esc(work.title)}</b><span>${esc(work.creator)} / ${esc(work.year)} / ${esc(work.field)}</span></figcaption></figure>`;
    }).join("");
    for (const id of proposal.candidateWorkIds) { if (usedWorks.has(id)) throw new Error(`cross-direction Work reuse: ${id}`); usedWorks.add(id); }
    const observations = proposal.evidenceIds.map((id) => {
      const record = byEvidence.get(id); if (!record) throw new Error(`proposal ${proposal.id} has missing evidence ${id}`);
      return `<li data-evidence-id="${esc(id)}"><b>${esc(record.workId)} / ${esc(record.assetId)}</b>: ${esc(record.observation)} <small>${esc(record.pageLocation)}</small></li>`;
    }).join("");
    return `<section class="proposal" data-proposal-id="${esc(proposal.id)}"><p class="number">Direction ${index + 1} / ${esc(proposal.routeId)}</p><div class="images">${figures}</div><div class="evidence"><h2>Observable relation</h2><p>${esc(proposal.commonMechanism)}</p><h3>Evidence</h3><ul>${observations}</ul><h3>Different manifestations</h3>${list(proposal.differentManifestations)}<h3>Boundary or counterexample</h3><p>${esc(proposal.boundary)}</p><h3>Risks</h3>${list(proposal.risks)}<h3>Continuation routes</h3>${list(proposal.continuationRoutes)}</div><div class="editorial"><p>Editorial title</p><h1>${esc(proposal.publicTitle)}</h1><p>${esc(proposal.editorialDescription)}</p></div></section>`;
  }).join("");
  const placeholder = "<!-- CONFIRMATION-START --><div class=\"gate\">Awaiting confirmation number</div><!-- CONFIRMATION-END -->";
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Topic proposals</title><style>*{box-sizing:border-box}body{margin:0;background:#f2efe7;color:#171916;font-family:system-ui,sans-serif}.proposal,header{padding:clamp(24px,5vw,72px);border-bottom:1px solid #171916}.proposal{display:grid;gap:28px}.number{font-family:ui-monospace,monospace}.images{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.images figure{margin:0}.images img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}.images figcaption{display:grid;gap:4px;padding-top:6px;font-size:12px}.evidence{max-width:72rem;line-height:1.65}.evidence small{display:block;opacity:.7}.editorial{border-top:1px solid;padding-top:20px;max-width:52rem}.editorial h1{font:500 clamp(36px,6vw,78px)/.95 Georgia,serif;margin:0}.gate{padding:24px;background:#173b36;color:#fff}@media(max-width:700px){.images{grid-template-columns:repeat(2,minmax(0,1fr))}}</style><body><header><h1>Topic proposals</h1><p>Evidence, observable relations, boundaries, and risks appear before editorial framing.</p></header>${sections}${placeholder}</body></html>`;
  await writeFile(resolve(root, "topic-proposals.html"), html);
  const challenge = await createChallenge(root, data.issueNumber, "theme", ["topic-proposals.html", "topic-proposals.json", "work-records.json", "asset-manifest.json", "evidence-records.json", "research-route-plan.json", "research-route-execution.json"], { themeIds: data.proposals.map((item) => item.id) });
  const confirmation = `<!-- CONFIRMATION-START --><div class="gate">Reply with the proposal ID and confirmation number: ${challenge.confirmationNumber}</div><!-- CONFIRMATION-END -->`;
  await writeFile(resolve(root, "topic-proposals.html"), html.replace(placeholder, confirmation));
  console.log(`Topic proposals await confirmation: ${challenge.confirmationNumber}`);
} catch (error) { fail(error); }
