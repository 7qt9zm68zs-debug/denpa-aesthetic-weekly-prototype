import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { catalogEntry } from "../src/lib/catalog.ts";
import { fail, issueArg, json } from "./common.mjs";
import { isFormalIssue } from "./issue-mode.mjs";

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  if (!isFormalIssue(issue)) {
    console.log(`${issue.issueMode} skipped: formal catalog unchanged`);
  } else {
    const catalogPath = "D:\\DenpaVisualIndex\\catalog.json";
    const catalog = JSON.parse((await readFile(catalogPath, "utf8")).replace(/^\uFEFF/, ""));
    if (catalog.issues.some((item) => item.issueNumber === issue.issueNumber || item.slug === issue.slug)) throw new Error("catalog 已存在相同期号或 slug");
    const [themeMeta, works, assetManifest] = await Promise.all([
      json(resolve(issueDir, "theme-meta.json")),
      json(resolve(issueDir, "works.json")),
      json(resolve(issueDir, "asset-manifest.json"))
    ]);
    const outputName = `${issue.issueNumber}-${issue.slug}`;
    catalog.issues.push(catalogEntry(issue, outputName, { themeMeta, works, assetManifest }));
    await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
    console.log(`Catalog updated: ${catalogPath}`);
  }
} catch (error) { fail(error); }
