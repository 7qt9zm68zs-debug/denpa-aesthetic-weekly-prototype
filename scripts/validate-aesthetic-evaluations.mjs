import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import schema from "../schemas/aesthetic-evaluation.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { isFormalIssue, readWorkflowState } from "./phase-gate.mjs";

try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json"));
  if (!isFormalIssue(issue)) { console.log("Aesthetic evaluation validation is only required for a formal issue"); process.exit(0); }
  const [assetFile, manifest, evidence, state] = await Promise.all([
    json(resolve(issueDir, "asset-aesthetic-evaluations.json")), json(resolve(issueDir, "asset-manifest.json")), json(resolve(issueDir, "evidence-records.json")), readWorkflowState(issueDir)
  ]);
  const evaluations = assetFile.evaluations ?? assetFile; if (!Array.isArray(evaluations)) throw new Error("asset evaluations must be an array");
  const formal = manifest.assets.filter((asset) => asset.status === "formal"); if (formal.length < 8 || formal.length > 12) throw new Error(`formal asset count must be 8-12; found ${formal.length}`);
  const formalById = new Map(formal.map((asset) => [asset.id, asset])); const evidenceIds = new Set(evidence.records.map((record) => record.evidenceId));
  const ajv = new Ajv2020({ allErrors: true, strict: false }); addFormats(ajv); const validate = ajv.compile(schema); const passed = new Set();
  for (const evaluation of evaluations) {
    if (!validate(evaluation)) throw new Error(`invalid asset evaluation ${evaluation.targetId}: ${ajv.errorsText(validate.errors)}`);
    const asset = formalById.get(evaluation.targetId); if (!asset) throw new Error(`evaluation references a non-formal Asset: ${evaluation.targetId}`);
    const q = evaluation.qualityQuestions; const allQuestionsPass = q.realAndInspectable && q.wholeWorkCoheres && q.formalHighlight && q.highlightIntegrated;
    for (const gate of evaluation.hardGateResults) {
      if (gate.status !== "pass") throw new Error(`formal Asset gate did not pass: ${evaluation.targetId}/${gate.gate}`);
      for (const evidenceId of gate.evidenceIds) {
        if (!evidenceIds.has(evidenceId) || !asset.evidenceIds.includes(evidenceId)) throw new Error(`gate evidence is not bound to the formal Asset: ${evaluation.targetId}/${evidenceId}`);
      }
    }
    if (evaluation.decision !== "pass" || !allQuestionsPass) throw new Error(`formal Asset fails content admission: ${evaluation.targetId}`);
    if (passed.has(evaluation.targetId)) throw new Error(`duplicate evaluation: ${evaluation.targetId}`); passed.add(evaluation.targetId);
  }
  const formalIds = new Set(state.formalAssetIds); if (passed.size !== formalById.size || [...formalById.keys()].some((id) => !passed.has(id)) || [...formalById.keys()].some((id) => !formalIds.has(id))) throw new Error("formal Assets, evaluations, and workflow records must match exactly");
  console.log(`Asset aesthetics valid: ${passed.size} evidence-bound formal Assets`);
} catch (error) { fail(error); }
