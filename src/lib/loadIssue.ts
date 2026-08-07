import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateIssueBundle } from "./validateIssue.ts";

export async function loadIssue(issueDir = process.env.DENPA_ISSUE_PATH) {
  if (!issueDir) throw new Error("DENPA_ISSUE_PATH is required; the Skill has no bundled fallback issue");
  const absolute = resolve(issueDir);
  const issue = await readFile(resolve(absolute, "issue.json"), "utf8").then(JSON.parse);
  const [artDirection, sources, assetManifest, layoutPlan, visibleCopy] = await Promise.all([
    readFile(resolve(absolute, "art-direction.json"), "utf8").then(JSON.parse),
    readFile(resolve(absolute, "sources.json"), "utf8").then(JSON.parse),
    readFile(resolve(absolute, "asset-manifest.json"), "utf8").then(JSON.parse),
    readFile(resolve(absolute, "layout-plan.json"), "utf8").then(JSON.parse),
    existsSync(resolve(absolute, "visible-copy.json"))
      ? readFile(resolve(absolute, "visible-copy.json"), "utf8").then(JSON.parse)
      : Promise.resolve({ issueNumber: issue.issueNumber, nodes: [] })
  ]);
  validateIssueBundle(absolute, issue, artDirection, sources, assetManifest);
  return { issueDir: absolute, issue, artDirection, sources, assetManifest, layoutPlan, visibleCopy };
}
