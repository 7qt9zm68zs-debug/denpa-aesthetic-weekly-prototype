import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { deriveWorkflow, writeWorkflowCache } from "./workflow-records.mjs";
export { isFormalIssue } from "./issue-mode.mjs";

export const STATUSES = ["awaiting-theme-confirmation", "preparing-materials", "awaiting-material-confirmation", "preparing-design-research", "awaiting-art-direction-confirmation", "preparing-prototype", "awaiting-prototype-confirmation", "approved-for-layout"];
export async function readWorkflowState(issueDir) { const issue = await json(resolve(issueDir, "issue.json")); const state = await deriveWorkflow(issueDir, issue.issueNumber); await writeWorkflowCache(issueDir, state); return state; }
export function assertWorkflowStatus(state, expected, issueDir) {
  if (!state || state.status !== expected) throw new Error(`workflow state must be ${expected}: ${issueDir}`);
  if (!["awaiting-theme-confirmation"].includes(expected) && !state.selectedThemeId) throw new Error("workflow state lacks a confirmed theme");
  if (["preparing-design-research", "awaiting-art-direction-confirmation", "preparing-prototype", "awaiting-prototype-confirmation", "approved-for-layout"].includes(expected) && (state.formalAssetIds?.length < 8 || state.formalAssetIds?.length > 12)) throw new Error("workflow state lacks 8-12 confirmed formal Assets");
  if (["preparing-prototype", "awaiting-prototype-confirmation", "approved-for-layout"].includes(expected) && !state.selectedDesignPackageId) throw new Error("workflow state lacks a selected structural direction");
}
if (process.argv[1]?.endsWith("phase-gate.mjs")) { try { const issueDir = issueArg(); const expected = process.argv[process.argv.indexOf("--status") + 1]; if (!STATUSES.includes(expected)) throw new Error(`unknown status: ${expected}`); assertWorkflowStatus(await readWorkflowState(issueDir), expected, issueDir); console.log(`Workflow status valid: ${expected}`); } catch (error) { fail(error); } }
