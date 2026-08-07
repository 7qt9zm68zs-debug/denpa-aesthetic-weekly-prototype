import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/curation-map.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";

const normalize = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const similarity = (a, b) => { const left = new Set(normalize(a).split(" ").filter(Boolean)); const right = new Set(normalize(b).split(" ").filter(Boolean)); const common = [...left].filter((token) => right.has(token)).length; return common / Math.max(1, new Set([...left, ...right]).size); };
const sameSet = (a, b) => a.size === b.size && [...a].every((id) => b.has(id));

try {
  const issueDir = issueArg();
  const [map, manifest, works] = await Promise.all([json(resolve(issueDir, "curation-map.json")), json(resolve(issueDir, "asset-manifest.json")), json(resolve(issueDir, "research-candidates.json"))]);
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(map)) throw new Error(`Curation map invalid: ${validate.errors.map((error) => `${error.instancePath} ${error.message}`).join(", ")}`);
  const assetIds = new Set(manifest.assets.map((asset) => asset.id)); const workIds = new Set(works.map((work) => work.id)); const relationIds = new Set(map.relations.map((relation) => relation.id));
  if (!sameSet(new Set(map.roles.map((entry) => entry.assetId)), assetIds) || !sameSet(new Set(map.sequence.map((entry) => entry.assetId)), assetIds)) throw new Error("Curation roles and sequence must cover exactly the formal Assets");
  for (const relation of map.relations) {
    if (!workIds.has(relation.fromWorkId) || !workIds.has(relation.toWorkId)) throw new Error(`Relation cites unknown Work: ${relation.id}`);
    for (const id of [...relation.fromAssetIds, ...relation.toAssetIds]) if (!assetIds.has(id)) throw new Error(`Relation cites unknown Asset: ${relation.id}/${id}`);
  }
  for (const entry of [...map.roles, ...map.sequence]) for (const id of entry.relationIds) if (!relationIds.has(id)) throw new Error(`Map cites unknown relation ID: ${id}`);
  const prose = map.relations.map((relation) => `${relation.fromEvidence} ${relation.toEvidence} ${relation.editorialFunction}`);
  if (new Set(prose.map(normalize)).size !== prose.length) throw new Error("Duplicate relation prose is not allowed");
  for (let i = 0; i < prose.length; i += 1) { let similar = 1; for (let j = 0; j < prose.length; j += 1) if (i !== j && similarity(prose[i], prose[j]) >= 0.72) similar += 1; if (similar >= 3) throw new Error("Three or more relation records are too similar"); }
  console.log(`Curation map valid: ${map.relations.length} relations, ${map.roles.length} Asset roles`);
} catch (error) { fail(error); }
