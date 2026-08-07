import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import researchSchema from "../schemas/design-research-package.schema.json" with { type: "json" };
import executionSchema from "../schemas/design-execution-package.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { readWorkflowState } from "./phase-gate.mjs";
import { withinIssue } from "./workflow-records.mjs";

async function requireFile(issueDir, path, label) { const full = withinIssue(issueDir, path); if (!existsSync(full)) throw new Error(`${label} is missing: ${path}`); if ((await readFile(full)).length < 20) throw new Error(`${label} is empty: ${path}`); }
try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json")); const state = await readWorkflowState(issueDir);
  const ajv = new Ajv2020({ allErrors: true, strict: false }); addFormats(ajv);
  const researchPath = resolve(issueDir, "design-research-package.json");
  if (existsSync(researchPath)) {
    const data = await json(researchPath); const validate = ajv.compile(researchSchema); if (!validate(data)) throw new Error(`design research package is invalid: ${ajv.errorsText(validate.errors)}`);
    if (data.issueNumber !== issue.issueNumber) throw new Error("design research package belongs to another issue");
    const signatures = new Set(); const siteKeys = new Set();
    for (const item of data.packages) {
      signatures.add(item.structureProposal.signature); siteKeys.add(new URL(item.reference.originalSiteUrl).hostname + new URL(item.reference.originalSiteUrl).pathname);
      await requireFile(issueDir, item.reference.desktopScreenshot, `${item.id} desktop source screenshot`); await requireFile(issueDir, item.reference.mobileScreenshot, `${item.id} mobile source screenshot`);
      const decisions = new Set(item.mechanisms.map((mechanism) => mechanism.decision)); if (!decisions.has("adopt") || !decisions.has("reject")) throw new Error(`${item.id} must record both adopted and rejected mechanisms`);
      for (const mechanism of item.mechanisms) await requireFile(issueDir, mechanism.evidenceScreenshot, `${item.id} mechanism evidence`);
    }
    if (signatures.size !== 3 || siteKeys.size !== 3) throw new Error("design directions must have three distinct structures and source sites");
  }
  const executionPath = resolve(issueDir, "design-execution-package.json");
  if (existsSync(executionPath)) {
    const [data, manifest] = await Promise.all([json(executionPath), json(resolve(issueDir, "asset-manifest.json"))]); const validate = ajv.compile(executionSchema); if (!validate(data)) throw new Error(`design execution package is invalid: ${ajv.errorsText(validate.errors)}`);
    if (data.issueNumber !== issue.issueNumber || (state.selectedDesignPackageId && data.designPackageId !== state.selectedDesignPackageId)) throw new Error("design execution package does not match workflow selection");
    const ids = new Set(manifest.assets.filter((asset) => asset.status === "formal").map((asset) => asset.id)); for (const id of data.prototype.assetIds) if (!ids.has(id)) throw new Error(`prototype uses a non-formal Asset: ${id}`);
    for (const path of [data.prototype.entryPath, data.prototype.desktopScreenshot, data.prototype.mobileScreenshot, ...data.prototype.codeFiles]) await requireFile(issueDir, path, "prototype artifact");
  }
  if (["awaiting-art-direction-confirmation", "preparing-prototype", "awaiting-prototype-confirmation", "approved-for-layout"].includes(state.status) && !existsSync(researchPath)) throw new Error("workflow requires a design research package");
  if (["awaiting-prototype-confirmation", "approved-for-layout"].includes(state.status) && !existsSync(executionPath)) throw new Error("workflow requires a design execution package");
  console.log("Design packages valid");
} catch (error) { fail(error); }
