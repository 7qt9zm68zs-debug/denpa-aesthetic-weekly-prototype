import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import workSchema from "../schemas/work-record.schema.json" with { type: "json" };
import sourceSchema from "../schemas/source-record.schema.json" with { type: "json" };
import { fail, issueArg, json, skillRoot } from "./common.mjs";
import { readWorkflowState, isFormalIssue } from "./phase-gate.mjs";
import { requireBlindResearch } from "./research-seed.mjs";

function run(script, issueDir) {
  const result = spawnSync(process.execPath, [resolve(skillRoot, "scripts", script), "--issue", issueDir], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${script} failed\n${result.stdout}\n${result.stderr}`);
}

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const formal = isFormalIssue(issue);
  const workflow = formal ? await readWorkflowState(issueDir) : null;
  if (formal && !workflow?.selectedThemeId) throw new Error("research requires a confirmed theme");
  if (formal) {
    await requireBlindResearch(issueDir, issue.issueNumber);
    run("validate-research-routes.mjs", issueDir);
    run("validate-evidence.mjs", issueDir);
  }

  const [sources, candidates] = await Promise.all([
    json(resolve(issueDir, "sources.json")),
    json(resolve(issueDir, "work-records.json"))
  ]);
  const ajv = new Ajv2020({ allErrors: true, strict: false }); addFormats(ajv);
  const sourceCheck = ajv.compile(sourceSchema);
  const workCheck = ajv.compile(workSchema);
  for (const source of sources) if (!sourceCheck(source)) throw new Error(`source schema failed: ${ajv.errorsText(sourceCheck.errors)}`);
  for (const work of candidates) if (!workCheck(work)) throw new Error(`Work schema failed for ${work.id}: ${ajv.errorsText(workCheck.errors)}`);

  if (formal) {
    const formalWorks = candidates.filter((work) => work.status === "formal");
    if (formalWorks.length < 4 || formalWorks.length > 6) throw new Error(`formal issues require 4-6 Works; found ${formalWorks.length}`);
    for (const work of formalWorks) {
      const review = work.qualityReview;
      if (!review || !review.realAndInspectable || !review.wholeWorkCoheres || !review.formalHighlight || !review.highlightIntegrated) throw new Error(`formal Work fails the four quality questions: ${work.id}`);
    }
  }
  console.log(`Research valid: ${issueDir}`);
} catch (error) {
  fail(error);
}
