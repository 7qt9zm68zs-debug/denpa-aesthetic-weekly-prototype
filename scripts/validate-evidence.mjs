import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import schema from "../schemas/evidence-record.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";

function normalized(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

try {
  const issueDir = issueArg();
  const [issue, evidence, works, manifest] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "evidence-records.json")),
    json(resolve(issueDir, "work-records.json")),
    json(resolve(issueDir, "asset-manifest.json"))
  ]);
  const ajv = new Ajv2020({ allErrors: true, strict: false }); addFormats(ajv);
  const validate = ajv.compile(schema);
  if (!validate(evidence)) throw new Error(`evidence-records.json is invalid: ${ajv.errorsText(validate.errors)}`);
  if (evidence.issueNumber !== issue.issueNumber) throw new Error("evidence issue number does not match issue.json");
  const workIds = new Set(works.map((work) => work.id));
  const assetIds = new Set(manifest.assets.map((asset) => asset.id));
  const seen = new Set();
  for (const record of evidence.records) {
    if (seen.has(record.evidenceId)) throw new Error(`duplicate evidence ID: ${record.evidenceId}`);
    seen.add(record.evidenceId);
    if (!workIds.has(record.workId)) throw new Error(`evidence references unknown Work: ${record.evidenceId}`);
    if (!assetIds.has(record.assetId)) throw new Error(`evidence references unknown Asset: ${record.evidenceId}`);
    const asset = manifest.assets.find((item) => item.id === record.assetId);
    if (asset.workId !== record.workId) throw new Error(`evidence Work/Asset mapping is invalid: ${record.evidenceId}`);
    const snapshot = resolve(issueDir, record.sourceSnapshotPath);
    if (!existsSync(snapshot)) throw new Error(`evidence snapshot is missing: ${record.evidenceId}`);
    const content = normalized(await readFile(snapshot, "utf8"));
    if (!content.includes(normalized(record.quotedText))) throw new Error(`evidence quote is absent from the captured source: ${record.evidenceId}`);
    if (record.verification.status !== "pass") throw new Error(`evidence has not passed independent verification: ${record.evidenceId}`);
    if (record.producerRunId === record.verification.verifierRunId || record.producerContext === record.verification.verifierContext) throw new Error(`evidence generator and verifier are not isolated: ${record.evidenceId}`);
  }
  console.log(`Evidence valid: ${evidence.records.length} records`);
} catch (error) {
  fail(error);
}
