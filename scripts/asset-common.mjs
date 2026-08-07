import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import manifestSchema from "../schemas/asset-manifest.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateManifestSchema = ajv.compile(manifestSchema);

export async function loadManifest(issueDir) {
  const manifestPath = resolve(issueDir, "asset-manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`缺少 asset-manifest.json: ${manifestPath}`);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (!validateManifestSchema(manifest)) throw new Error(`asset-manifest Schema 失败: ${ajv.errorsText(validateManifestSchema.errors)}`);
  return manifest;
}

export function localAssetPath(issueDir, localPath) {
  if (/^(https?:|data:|file:)/i.test(localPath)) throw new Error(`素材 localPath 不得是热链或 URI: ${localPath}`);
  const root = resolve(issueDir);
  const target = resolve(issueDir, localPath);
  if (target !== root && !target.startsWith(`${root}${sep}`)) throw new Error(`素材路径越界: ${localPath}`);
  return target;
}

export function relativeAssetPath(issueDir, path) {
  return relative(resolve(issueDir), resolve(path)).replaceAll("\\", "/");
}

export function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

export { existsSync };
