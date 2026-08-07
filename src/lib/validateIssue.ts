import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import issueSchema from "../../schemas/issue.schema.json" with { type: "json" };
import artSchema from "../../schemas/art-direction.schema.json" with { type: "json" };
import sourceSchema from "../../schemas/source-record.schema.json" with { type: "json" };
import assetManifestSchema from "../../schemas/asset-manifest.schema.json" with { type: "json" };
import { findForbidden } from "./forbiddenPhrases.ts";
import { assertSources } from "./sourcePolicy.ts";
import { getIssueMode, isSystemTest } from "../../scripts/issue-mode.mjs";

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateIssueSchema = ajv.compile(issueSchema);
const validateArtSchema = ajv.compile(artSchema);
const validateSourceSchema = ajv.compile(sourceSchema);
const validateAssetManifestSchema = ajv.compile(assetManifestSchema);

function formatErrors(errors: any[] | null | undefined): string {
  return (errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");
}

export function validateIssueBundle(issueDir: string, issue: any, art: any, sources: any[], assetManifest?: any): void {
  if (!validateIssueSchema(issue)) throw new Error(`issue.json Schema 失败: ${formatErrors(validateIssueSchema.errors)}`);
  if (!validateArtSchema(art)) throw new Error(`art-direction.json Schema 失败: ${formatErrors(validateArtSchema.errors)}`);
  for (const source of sources) {
    if (!validateSourceSchema(source)) throw new Error(`sources.json Schema 失败: ${formatErrors(validateSourceSchema.errors)}`);
  }
  if (!assetManifest) throw new Error("缺少 asset-manifest.json");
  if (!validateAssetManifestSchema(assetManifest)) throw new Error(`asset-manifest.json Schema 失败: ${formatErrors(validateAssetManifestSchema.errors)}`);
  if (assetManifest.issueNumber !== issue.issueNumber) throw new Error("asset-manifest issueNumber 与 issue.json 不一致");
  if (issue.publicationMode !== "private-study") throw new Error("当前生成器默认只允许 private-study");
  getIssueMode(issue);

  const text = JSON.stringify(issue);
  const forbidden = findForbidden(text);
  if (forbidden.length) throw new Error(`出现禁用短语: ${forbidden.join("、")}`);

  assertSources(issue.sourceIds, sources, isSystemTest(issue));
}
