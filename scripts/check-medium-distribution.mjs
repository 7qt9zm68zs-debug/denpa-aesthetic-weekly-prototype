import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { isFormalIssue } from "./phase-gate.mjs";

const normalized = (value) => String(value ?? "").trim().toLocaleLowerCase();

/**
 * Distribution belongs to the selected Works, not their downloaded file
 * encodings. PNG screenshots can represent several genuinely different fields.
 */
export function validateFormalWorkDistribution(manifest, works) {
  const formalAssets = manifest.assets.filter((asset) => asset.status === "formal");
  if (!formalAssets.length) throw new Error("Formal issue has no formal Assets to evaluate for distribution");

  const worksById = new Map(works.map((work) => [work.id, work]));
  const selectedWorks = new Map();
  for (const asset of formalAssets) {
    const work = worksById.get(asset.workId);
    if (!work) throw new Error(`Formal Asset references an unknown Work: ${asset.id}/${asset.workId}`);
    if (work.status !== "formal") throw new Error(`Formal Asset must reference a formal Work: ${asset.id}/${asset.workId}`);

    const field = normalized(work.field);
    const route = normalized(work.discoveryRoute);
    if (!field) throw new Error(`Formal Work is missing a usable field: ${work.id}`);
    if (!route) throw new Error(`Formal Work is missing a usable discovery route: ${work.id}`);
    if (asset.discoveryRoute && normalized(asset.discoveryRoute) !== route) {
      throw new Error(`Formal Asset route does not match its Work route: ${asset.id}/${work.id}`);
    }
    selectedWorks.set(work.id, work);
  }

  const fields = new Set([...selectedWorks.values()].map((work) => normalized(work.field)));
  const routes = new Set([...selectedWorks.values()].map((work) => normalized(work.discoveryRoute)));
  if (fields.size < 3) {
    throw new Error(`Formal selection requires at least 3 distinct Work fields; found ${fields.size}: ${[...fields].join(", ")}`);
  }
  if (routes.size < 2) {
    throw new Error(`Formal selection requires at least 2 independent discovery routes; found ${routes.size}: ${[...routes].join(", ")}`);
  }
  return { formalAssetCount: formalAssets.length, formalWorkCount: selectedWorks.size, fields: [...fields], routes: [...routes] };
}

try {
  const root = issueArg();
  const issue = await json(resolve(root, "issue.json"));
  if (!isFormalIssue(issue)) {
    console.log("Distribution check skipped for non-formal issue");
    process.exit(0);
  }
  const [manifest, works] = await Promise.all([
    json(resolve(root, "asset-manifest.json")),
    json(resolve(root, "work-records.json"))
  ]);
  const result = validateFormalWorkDistribution(manifest, works);
  console.log(`Distribution valid: ${result.formalWorkCount} formal Works across ${result.fields.length} fields and ${result.routes.length} routes`);
} catch (error) {
  fail(error);
}
