import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { createReceipt, deriveWorkflow, readChallenge, writeWorkflowCache } from "./workflow-records.mjs";
import { isFormalIssue } from "./issue-mode.mjs";

function arg(name) { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; }
function list(value) { return String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean); }
async function archiveUnselectedTopics(issueDir, selectedThemeId) {
  const proposals = await json(resolve(issueDir, "topic-proposals.json")); const selected = proposals.proposals.find((item) => item.id === selectedThemeId);
  if (!selected) throw new Error(`selected proposal does not exist: ${selectedThemeId}`);
  await writeFile(resolve(issueDir, "topic-archive.json"), `${JSON.stringify({ issueNumber: proposals.issueNumber, selectedThemeId, selectedPool: { candidateWorkIds: selected.candidateWorkIds, previewAssetIds: selected.previewAssetIds }, archivedDirections: proposals.proposals.filter((item) => item.id !== selectedThemeId).map((item) => ({ id: item.id, candidateWorkIds: item.candidateWorkIds, previewAssetIds: item.previewAssetIds })), archivedAt: new Date().toISOString() }, null, 2)}\n`);
}
function requireGate(script, issueDir) {
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, script), "--issue", issueDir], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${script} blocked confirmation\n${result.stdout}\n${result.stderr}`);
}
try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json")); const responsePath = arg("--response-file");
  if (!responsePath || responsePath.includes("..") || resolve(responsePath) === responsePath) throw new Error("--response-file must be a relative path inside the current Issue");
  const responseText = (await readFile(resolve(issueDir, responsePath), "utf8")).trim(); const state = await deriveWorkflow(issueDir, issue.issueNumber);
  const stages = { "awaiting-theme-confirmation": "theme", "awaiting-material-confirmation": "materials", "awaiting-art-direction-confirmation": "art-direction", "awaiting-prototype-confirmation": "prototype" };
  const stage = stages[state.status]; if (!stage) throw new Error(`workflow is not waiting for a human confirmation: ${state.status}`);
  const challenge = await readChallenge(issueDir, stage); if (!challenge) throw new Error(`missing confirmation challenge: ${stage}`);
  if (isFormalIssue(issue)) {
    requireGate("validate-research-routes.mjs", issueDir);
    if (["materials", "art-direction", "prototype"].includes(stage)) requireGate("check-medium-distribution.mjs", issueDir);
  }
  const themeId = arg("--theme") ?? null; const designPackageId = arg("--design-package") ?? null;
  if (stage === "theme" && (!themeId || !challenge.allowedSelections.themeIds.includes(themeId) || !responseText.includes(themeId))) throw new Error("theme choice is not on the current proposal page");
  if (stage === "art-direction" && (!designPackageId || !challenge.allowedSelections.designPackageIds.includes(designPackageId) || !responseText.includes(designPackageId))) throw new Error("design choice is not on the current proposal page");
  await createReceipt(issueDir, challenge, responseText, { themeId: stage === "theme" ? themeId : state.selectedThemeId, designPackageId: stage === "art-direction" ? designPackageId : null, materialReview: stage === "materials" ? "approved" : null, prototypeReview: stage === "prototype" ? "approved" : null }, { confirmationMode: arg("--confirmation-mode") ?? "full", changeScope: arg("--change-scope") ?? stage, baseReceiptDigest: arg("--base-receipt-digest") ?? null, addedIds: list(arg("--added")), removedIds: list(arg("--removed")) });
  if (stage === "theme") await archiveUnselectedTopics(issueDir, themeId);
  const next = await deriveWorkflow(issueDir, issue.issueNumber); await writeWorkflowCache(issueDir, next); console.log(`Workflow updated: ${state.status} -> ${next.status}`);
} catch (error) { fail(error); }
