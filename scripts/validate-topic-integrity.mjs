import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg } from "./common.mjs";

function overlap(left, right) { return [...left].filter((value) => right.has(value)); }
function esc(value) { return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }

try {
  const root = issueArg();
  const [works, manifest, proposals, evidence, routes] = await Promise.all([
    readFile(resolve(root, "work-records.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "asset-manifest.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "topic-proposals.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "evidence-records.json"), "utf8").then(JSON.parse),
    readFile(resolve(root, "research-route-plan.json"), "utf8").then(JSON.parse)
  ]);
  const workById = new Map(works.map((item) => [item.id, item]));
  const assetById = new Map(manifest.assets.map((item) => [item.id, item]));
  const evidenceById = new Map(evidence.records.map((item) => [item.evidenceId, item]));
  const routeIds = new Set(routes.routes.map((item) => item.routeId));
  const failures = [];
  const pools = [];
  for (const proposal of proposals.proposals ?? []) {
    if (!routeIds.has(proposal.routeId)) failures.push(`${proposal.id}: unknown route`);
    const worksInProposal = new Set(proposal.candidateWorkIds);
    const assetsInProposal = new Set(proposal.previewAssetIds);
    if (worksInProposal.size < 4 || worksInProposal.size > 6) failures.push(`${proposal.id}: requires 4-6 visible Works`);
    for (const workId of worksInProposal) {
      const work = workById.get(workId);
      if (!work) failures.push(`${proposal.id}: unknown Work ${workId}`);
      else if (work.discoveryRoute !== proposal.routeId) failures.push(`${proposal.id}: Work ${workId} came from another route`);
    }
    for (const assetId of assetsInProposal) {
      const asset = assetById.get(assetId);
      if (!asset) failures.push(`${proposal.id}: unknown Asset ${assetId}`);
      else if (!existsSync(resolve(root, asset.localPath))) failures.push(`${proposal.id}: missing local Asset ${assetId}`);
      else if (!worksInProposal.has(asset.workId)) failures.push(`${proposal.id}: Asset ${assetId} is not owned by a proposal Work`);
    }
    const evidenceWorks = new Set();
    for (const evidenceId of proposal.evidenceIds) {
      const record = evidenceById.get(evidenceId);
      if (!record) failures.push(`${proposal.id}: missing evidence ${evidenceId}`);
      else {
        evidenceWorks.add(record.workId);
        if (!worksInProposal.has(record.workId) || !assetsInProposal.has(record.assetId)) failures.push(`${proposal.id}: evidence ${evidenceId} is outside its own pool`);
      }
    }
    if (evidenceWorks.size < 3) failures.push(`${proposal.id}: common mechanism needs evidence from at least three Works`);
    pools.push({ id: proposal.id, works: worksInProposal, assets: assetsInProposal, routeId: proposal.routeId });
  }
  if (new Set(pools.map((pool) => pool.routeId)).size !== 3) failures.push("three directions must use three independent routes");
  for (let index = 0; index < pools.length; index += 1) for (let other = index + 1; other < pools.length; other += 1) {
    const sharedWorks = overlap(pools[index].works, pools[other].works);
    const sharedAssets = overlap(pools[index].assets, pools[other].assets);
    if (sharedWorks.length) failures.push(`${pools[index].id}/${pools[other].id}: Work reuse ${sharedWorks.join(", ")}`);
    if (sharedAssets.length) failures.push(`${pools[index].id}/${pools[other].id}: Asset reuse ${sharedAssets.join(", ")}`);
  }
  const rows = pools.map((pool) => `<tr><td>${esc(pool.id)}</td><td>${esc(pool.routeId)}</td><td>${pool.works.size}</td><td>${pool.assets.size}</td></tr>`).join("");
  await writeFile(resolve(root, "work-asset-integrity-report.html"), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>research integrity</title><body><h1>Research integrity</h1><p>${failures.length ? "failed" : "passed"}</p><table><tr><th>proposal</th><th>route</th><th>works</th><th>assets</th></tr>${rows}</table>${failures.length ? `<ul>${failures.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}</body></html>`);
  if (failures.length) throw new Error(failures.join("; "));
  console.log(`Topic integrity valid: ${pools.length} independent directions`);
} catch (error) { fail(error); }
