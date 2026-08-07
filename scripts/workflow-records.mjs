import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import challengeSchema from "../schemas/workflow-challenge.schema.json" with { type: "json" };
import receiptSchema from "../schemas/workflow-receipt.schema.json" with { type: "json" };

export const STAGES = ["theme", "materials", "art-direction", "prototype"];
const keyPath = resolve("D:/DenpaVisualIndex/.workflow-record-key");

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  return value;
}
export const canonical = (value) => JSON.stringify(stable(value));
export const digestValue = (value) => createHash("sha256").update(canonical(value)).digest("hex");

export function withinIssue(issueDir, candidate) {
  if (isAbsolute(candidate)) throw new Error(`issue artifact path must be relative: ${candidate}`);
  const root = resolve(issueDir); const full = resolve(root, candidate);
  if (full !== root && !full.startsWith(`${root}${sep}`)) throw new Error(`artifact path escapes issue: ${candidate}`);
  return full;
}

async function key() {
  await mkdir(resolve(keyPath, ".."), { recursive: true });
  if (!existsSync(keyPath)) await writeFile(keyPath, randomBytes(32).toString("hex"), { mode: 0o600 });
  return (await readFile(keyPath, "utf8")).trim();
}
export async function artifactDigest(issueDir, artifactPaths) {
  const hash = createHash("sha256");
  for (const path of [...artifactPaths].sort()) {
    const full = withinIssue(issueDir, path); let content = await readFile(full);
    if (/\.html?$/i.test(path)) content = Buffer.from(content.toString("utf8").replace(/<!-- CONFIRMATION-START -->[\s\S]*?<!-- CONFIRMATION-END -->/g, "<!-- CONFIRMATION-BLOCK -->"));
    hash.update(path.replaceAll("\\", "/")); hash.update(content);
  }
  return hash.digest("hex");
}
function validators() { const ajv = new Ajv2020({ allErrors: true, strict: false }); addFormats(ajv); return { validateChallenge: ajv.compile(challengeSchema), validateReceipt: ajv.compile(receiptSchema), ajv }; }
export function workflowDir(issueDir) { return resolve(issueDir, ".workflow"); }
export function challengePath(issueDir, stage) { return resolve(workflowDir(issueDir), "challenges", `${stage}.json`); }
export function receiptPath(issueDir, stage) { return resolve(workflowDir(issueDir), "receipts", `${String(STAGES.indexOf(stage) + 1).padStart(2, "0")}-${stage}.json`); }
async function archiveIfPresent(path, dir) { if (existsSync(path)) { await mkdir(dir, { recursive: true }); await rename(path, resolve(dir, path.split(/[\\/]/).at(-1))); } }
export async function invalidateFromStage(issueDir, stage) {
  const start = STAGES.indexOf(stage); if (start < 0) throw new Error(`unknown confirmation stage: ${stage}`);
  const archive = resolve(workflowDir(issueDir), "archive", `${Date.now()}-${stage}`);
  for (const current of STAGES.slice(start)) { await archiveIfPresent(challengePath(issueDir, current), archive); await archiveIfPresent(receiptPath(issueDir, current), archive); }
}
export async function readChallenge(issueDir, stage) { const path = challengePath(issueDir, stage); if (!existsSync(path)) return null; const value = JSON.parse(await readFile(path, "utf8")); const { validateChallenge, ajv } = validators(); if (!validateChallenge(value)) throw new Error(`invalid confirmation challenge: ${ajv.errorsText(validateChallenge.errors)}`); return value; }
export async function readReceipt(issueDir, stage) { const path = receiptPath(issueDir, stage); if (!existsSync(path)) return null; const value = JSON.parse(await readFile(path, "utf8")); const { validateReceipt, ajv } = validators(); if (!validateReceipt(value)) throw new Error(`invalid confirmation receipt: ${ajv.errorsText(validateReceipt.errors)}`); return value; }

async function assertStageInputs(issueDir, issueNumber, stage) {
  if (stage === "theme") {
    for (const file of ["research-seed.json", "research-route-plan.json", "research-route-execution.json", "blind-research-state.json", "evidence-records.json"]) if (!existsSync(resolve(issueDir, file))) throw new Error(`theme confirmation requires ${file}`);
  }
  if (stage === "materials" && !existsSync(resolve(issueDir, "asset-manifest.json"))) throw new Error("material confirmation requires asset-manifest.json");
  if (stage === "art-direction" && !existsSync(resolve(issueDir, "design-research-package.json"))) throw new Error("art-direction confirmation requires design-research-package.json");
  if (stage === "prototype" && !existsSync(resolve(issueDir, "design-execution-package.json"))) throw new Error("prototype confirmation requires design-execution-package.json");
}

export async function createChallenge(issueDir, issueNumber, stage, artifactPaths, allowedSelections = {}) {
  if (!STAGES.includes(stage)) throw new Error(`unknown confirmation stage: ${stage}`);
  await assertStageInputs(issueDir, issueNumber, stage); await invalidateFromStage(issueDir, stage);
  const previousStage = STAGES[STAGES.indexOf(stage) - 1]; const previous = previousStage ? await readReceipt(issueDir, previousStage) : null;
  if (previousStage && !previous) throw new Error(`missing prior confirmation: ${previousStage}`);
  const challenge = {
    version: 3, issueNumber, stage, confirmationNumber: randomBytes(5).toString("hex").slice(0, 6).toUpperCase(),
    artifactPaths: artifactPaths.map((path) => relative(issueDir, withinIssue(issueDir, path)).replaceAll("\\", "/")), artifactDigest: await artifactDigest(issueDir, artifactPaths),
    allowedSelections: { themeIds: [], designPackageIds: [], materialReviews: [], prototypeReviews: [], ...allowedSelections }, previousReceiptDigest: previous?.receiptDigest ?? null, createdAt: new Date().toISOString()
  };
  await mkdir(resolve(workflowDir(issueDir), "challenges"), { recursive: true }); await writeFile(challengePath(issueDir, stage), `${JSON.stringify(challenge, null, 2)}\n`); return challenge;
}
async function recordCheck(value) { return createHmac("sha256", await key()).update(canonical(value)).digest("hex"); }
export async function createReceipt(issueDir, challenge, responseText, selections, amendment = {}) {
  if (await readReceipt(issueDir, challenge.stage)) throw new Error(`confirmation already used: ${challenge.stage}`);
  if (!responseText.includes(challenge.confirmationNumber)) throw new Error("confirmation number is absent from user response");
  if (await artifactDigest(issueDir, challenge.artifactPaths) !== challenge.artifactDigest) throw new Error("confirmation artifacts changed; create a fresh challenge");
  if (challenge.stage === "theme" && !challenge.allowedSelections.themeIds.includes(selections.themeId)) throw new Error("theme choice is not on the current proposal page");
  if (challenge.stage === "materials" && selections.materialReview !== "approved") throw new Error("materials must be explicitly approved");
  if (challenge.stage === "art-direction" && !challenge.allowedSelections.designPackageIds.includes(selections.designPackageId)) throw new Error("design choice is not on the current proposal page");
  if (challenge.stage === "prototype" && selections.prototypeReview !== "approved") throw new Error("prototype must be explicitly approved");
  const base = { version: 3, issueNumber: challenge.issueNumber, stage: challenge.stage, confirmationNumber: challenge.confirmationNumber, artifactDigest: challenge.artifactDigest, responseText, selections, previousReceiptDigest: challenge.previousReceiptDigest, createdAt: new Date().toISOString(), confirmationMode: amendment.confirmationMode ?? "full", changeScope: amendment.changeScope ?? challenge.stage, baseReceiptDigest: amendment.baseReceiptDigest ?? null, addedIds: amendment.addedIds ?? [], removedIds: amendment.removedIds ?? [], effectiveSelectionDigest: digestValue(selections) };
  const receiptDigest = digestValue(base); const withDigest = { ...base, receiptDigest }; const receipt = { ...withDigest, recordCheck: await recordCheck(withDigest) };
  await mkdir(resolve(workflowDir(issueDir), "receipts"), { recursive: true }); await writeFile(receiptPath(issueDir, challenge.stage), `${JSON.stringify(receipt, null, 2)}\n`); return receipt;
}
export async function verifyReceipt(issueDir, stage, previousDigest = null) {
  const receipt = await readReceipt(issueDir, stage); if (!receipt) return null;
  if (receipt.previousReceiptDigest !== previousDigest) throw new Error(`receipt sequence is invalid: ${stage}`);
  const challenge = await readChallenge(issueDir, stage);
  if (!challenge || challenge.confirmationNumber !== receipt.confirmationNumber || challenge.artifactDigest !== receipt.artifactDigest) throw new Error(`receipt does not match its challenge: ${stage}`);
  if (await artifactDigest(issueDir, challenge.artifactPaths) !== receipt.artifactDigest) throw new Error(`confirmed artifacts changed: ${stage}`);
  const { recordCheck: actual, ...withDigest } = receipt; const { receiptDigest, ...base } = withDigest;
  if (digestValue(base) !== receiptDigest || await recordCheck(withDigest) !== actual) throw new Error(`receipt integrity failed: ${stage}`);
  return receipt;
}
async function formalAssetIds(issueDir) { const path = resolve(issueDir, "asset-manifest.json"); if (!existsSync(path)) return []; const manifest = JSON.parse(await readFile(path, "utf8")); return (manifest.assets ?? []).filter((asset) => asset.status === "formal").map((asset) => asset.id); }
export async function deriveWorkflow(issueDir, issueNumber) {
  let previousDigest = null; const receipts = [];
  for (const stage of STAGES) { const receipt = await verifyReceipt(issueDir, stage, previousDigest); if (!receipt) break; if (receipt.issueNumber !== issueNumber) throw new Error(`receipt belongs to another issue: ${stage}`); receipts.push(receipt); previousDigest = receipt.receiptDigest; }
  const byStage = new Map(receipts.map((receipt) => [receipt.stage, receipt]));
  const challenge = async (stage) => readChallenge(issueDir, stage);
  const themeChallenge = await challenge("theme");
  if (!receipts.length && !themeChallenge) throw new Error("missing theme confirmation challenge");
  const theme = byStage.get("theme"), materials = byStage.get("materials"), art = byStage.get("art-direction"), prototype = byStage.get("prototype");
  const materialsChallenge = theme ? await challenge("materials") : null; const artChallenge = materials ? await challenge("art-direction") : null; const prototypeChallenge = art ? await challenge("prototype") : null;
  const status = prototype ? "approved-for-layout" : prototypeChallenge ? "awaiting-prototype-confirmation" : art ? "preparing-prototype" : artChallenge ? "awaiting-art-direction-confirmation" : materials ? "preparing-design-research" : materialsChallenge ? "awaiting-material-confirmation" : theme ? "preparing-materials" : "awaiting-theme-confirmation";
  return { issueNumber, status, selectedThemeId: theme?.selections.themeId ?? null, formalAssetIds: materials ? await formalAssetIds(issueDir) : [], selectedDesignPackageId: art?.selections.designPackageId ?? null, updatedAt: receipts.at(-1)?.createdAt ?? themeChallenge.createdAt, history: receipts.map((receipt) => ({ stage: receipt.stage, changedAt: receipt.createdAt, receiptDigest: receipt.receiptDigest })) };
}
export async function writeWorkflowCache(issueDir, state) { await writeFile(resolve(issueDir, "workflow-state.json"), `${JSON.stringify(state, null, 2)}\n`); }
