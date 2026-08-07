import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/layout-plan.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { readWorkflowState, assertWorkflowStatus, isFormalIssue } from "./phase-gate.mjs";
try {
  const issueDir = issueArg();
  const [issue, plan, manifest] = await Promise.all([json(resolve(issueDir, "issue.json")), json(resolve(issueDir, "layout-plan.json")), json(resolve(issueDir, "asset-manifest.json"))]);
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(plan)) throw new Error(`Layout plan invalid: ${validate.errors.map((e) => `${e.instancePath} ${e.message}`).join(", ")}`);
  if (plan.issueNumber !== issue.issueNumber) throw new Error("Layout issue number mismatch");
  const ids = new Set(plan.segments.map((segment) => segment.id));
  if (ids.size !== plan.segments.length || plan.readingOrder.length !== ids.size || plan.readingOrder.some((id) => !ids.has(id))) throw new Error("Reading order must cover every segment exactly once");
  for (const segment of plan.segments) {
    if (!segment.whitespacePurpose.trim()) throw new Error(`Segment lacks whitespace purpose: ${segment.id}`);
    for (const id of segment.sourceIds) if (id && !(issue.sourceIds ?? []).includes(id)) throw new Error(`Unknown source in segment ${segment.id}: ${id}`);
    if (segment.duty === "CREATIVE TECHNOLOGY LAB" && segment.assetIds.length === 0) throw new Error("Creative Technology Lab requires a visible local demo Asset");
  }
  if (isFormalIssue(issue)) {
    assertWorkflowStatus(await readWorkflowState(issueDir), "approved-for-layout", issueDir);
    const formal = new Set((await readWorkflowState(issueDir)).formalAssetIds);
    const planned = new Set(plan.segments.flatMap((segment) => segment.assetIds));
    for (const id of formal) if (!planned.has(id)) throw new Error(`Formal Asset missing from layout: ${id}`);
    for (const id of planned) if (!formal.has(id)) throw new Error(`Non-formal Asset used in layout: ${id}`);
    const manifestIds = new Set(manifest.assets.map((asset) => asset.id));
    for (const id of planned) if (!manifestIds.has(id)) throw new Error(`Unknown Asset in layout: ${id}`);
  }
  console.log(`Layout plan valid: ${plan.segments.length} segments`);
} catch (error) { fail(error); }
