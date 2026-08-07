import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fail, issueArg, json, skillRoot } from "./common.mjs";
import { getIssueMode, issueOutput } from "./issue-mode.mjs";
import { readWorkflowState, assertWorkflowStatus } from "./phase-gate.mjs";

function run(script, issueDir, extra = []) {
  const result = spawnSync(process.execPath, [resolve(skillRoot, "scripts", script), "--issue", issueDir, ...extra], {
    cwd: skillRoot,
    encoding: "utf8"
  });
  if (result.status !== 0) throw new Error(`${script} stopped\n${result.stdout}\n${result.stderr}`);
  process.stdout.write(result.stdout);
}

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  if (getIssueMode(issue) !== "formal") throw new Error("The formal pipeline only accepts issueMode=formal");
  assertWorkflowStatus(await readWorkflowState(issueDir), "approved-for-layout", issueDir);

  run("check-skill-purity.mjs", issueDir);
  for (const script of [
    "validate-issue.mjs",
    "check-topic-proposals.mjs",
    "check-theme-history.mjs",
    "validate-research.mjs",
    "validate-evidence.mjs",
    "validate-research-routes.mjs",
    "validate-aesthetic-evaluations.mjs",
    "validate-curation-map.mjs",
    "check-assets.mjs",
    "check-case-history.mjs",
    "check-duplicate-assets.mjs",
    "check-editorial-quality.mjs",
    "check-diversity.mjs",
    "check-medium-distribution.mjs",
    "validate-design-package.mjs",
    "validate-layout-plan.mjs",
    "check-attribution.mjs",
    "check-language.mjs"
  ]) run(script, issueDir);

  run("build-issue.mjs", issueDir);
  const destination = issueOutput(issue);
  const outputDir = resolve(destination.root, destination.name);
  run("check-visible-copy.mjs", issueDir, ["--output", outputDir]);
  run("run-visual-qa.mjs", issueDir);
  run("run-aesthetic-audit.mjs", issueDir);
  run("validate-release-manifest.mjs", issueDir);
  console.log(`Formal local pipeline completed: ${outputDir}`);
} catch (error) {
  fail(error);
}
