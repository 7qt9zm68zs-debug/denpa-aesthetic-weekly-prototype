import { resolve } from "node:path";
import { validateIssueBundle } from "../src/lib/validateIssue.ts";
import { fail, issueArg, json } from "./common.mjs";
import { readWorkflowState, assertWorkflowStatus, isFormalIssue } from "./phase-gate.mjs";

try {
  const issueDir = issueArg();
  const [issue, art, sources, assetManifest] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "art-direction.json")),
    json(resolve(issueDir, "sources.json")),
    json(resolve(issueDir, "asset-manifest.json"))
  ]);
  if (isFormalIssue(issue)) assertWorkflowStatus(await readWorkflowState(issueDir), "approved-for-layout", issueDir);
  validateIssueBundle(issueDir, issue, art, sources, assetManifest);
  console.log(`Issue valid: ${issueDir}`);
} catch (error) { fail(error); }
