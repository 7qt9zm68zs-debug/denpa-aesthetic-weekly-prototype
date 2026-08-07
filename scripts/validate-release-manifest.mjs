import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { isAbsolute, resolve, sep } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import schema from "../schemas/release-manifest.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { readWorkflowState, assertWorkflowStatus, isFormalIssue } from "./phase-gate.mjs";
import { issueOutput } from "./issue-mode.mjs";

const digestFile = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");

function requireWithin(root, path) {
  const full = isAbsolute(path) ? resolve(path) : resolve(root, path);
  const base = resolve(root);
  if (full !== base && !full.startsWith(`${base}${sep}`)) throw new Error(`QA evidence is outside the current issue: ${path}`);
  return full;
}

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const manifestPath = resolve(issueDir, "release-manifest.json");
  const manifest = await json(manifestPath);
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  if (!validate(manifest)) throw new Error(`Release manifest invalid: ${ajv.errorsText(validate.errors)}`);
  if (manifest.issueNumber !== issue.issueNumber || manifest.slug !== issue.slug) throw new Error("Release manifest does not match issue.json");

  const destination = issueOutput(issue);
  const outputDir = resolve(destination.root, destination.name);
  for (const name of ["index.html", "styles.css", "release-manifest.json"]) {
    if (!existsSync(resolve(outputDir, name))) throw new Error(`Release output is missing ${name}`);
  }
  if (await digestFile(manifestPath) !== await digestFile(resolve(outputDir, "release-manifest.json"))) throw new Error("Issue and output release manifests differ");

  if (isFormalIssue(issue)) {
    assertWorkflowStatus(await readWorkflowState(issueDir), "approved-for-layout", issueDir);
    if (manifest.qaStatus !== "pass") throw new Error("Formal release remains pending until all final checks pass");

    const runState = await json(resolve(issueDir, "qa-run-state.json"));
    if (!Array.isArray(runState.runs) || runState.runs.length < 2) throw new Error("Formal release requires at least two QA rounds");
    const lastTwo = runState.runs.slice(-2);
    if (!lastTwo.every((run) => run.bundleDigest && run.desktopScreenshotDigest && run.mobileScreenshotDigest)) throw new Error("QA rounds are missing page or screenshot digests");
    if (lastTwo[0].bundleDigest === lastTwo[1].bundleDigest) throw new Error("The final two QA rounds used the same page bundle");
    for (const run of lastTwo) {
      for (const [pathKey, digestKey] of [["desktopScreenshot", "desktopScreenshotDigest"], ["mobileScreenshot", "mobileScreenshotDigest"]]) {
        const path = requireWithin(resolve(issueDir, "qa"), run[pathKey]);
        if (!existsSync(path)) throw new Error(`QA screenshot is missing: ${run[pathKey]}`);
        if (await digestFile(path) !== run[digestKey]) throw new Error(`QA screenshot digest does not match: ${run[pathKey]}`);
      }
    }

    const metrics = await json(resolve(issueDir, "qa-metrics.json"));
    if (metrics.runNumber !== runState.runs.at(-1).runNumber) throw new Error("QA metrics do not describe the latest QA round");
    if (!metrics.views?.every((view) => !view.overflow && !view.brokenImages?.length && !view.unexpectedImages?.length && !view.missingAssetIds?.length && !view.missingSegmentIds?.length && !view.unexpectedSegmentIds?.length && !view.misplacedAssets?.length && !view.sparseSections?.length && !view.lowCoverage && !view.excessiveBlank)) {
      throw new Error("Latest QA metrics contain unresolved page problems");
    }

    const audit = await json(resolve(issueDir, "aesthetic-audit.json"));
    if (audit.status !== "pass" || audit.total < 84 || audit.rounds < 2) throw new Error("Final aesthetic evaluation has not passed");
    for (const name of ["page-aesthetic-evaluation.json", "design-revision-plan.json", "visible-copy.json", "excerpt-source-map.json", "research-seed.json", "blind-research-state.json", "layout-diversity-audit.json", "asset-distinctness-audit.json", "editorial-density-audit.json"]) {
      if (!existsSync(resolve(issueDir, name))) throw new Error(`Formal release is missing ${name}`);
    }
  }

  console.log(`Release manifest and evidence valid: ${manifest.issueNumber}-${manifest.slug} (${manifest.qaStatus}, local-only)`);
} catch (error) {
  fail(error);
}
