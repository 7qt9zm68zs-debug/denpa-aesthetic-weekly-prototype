import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";

try {
  const issueDir = issueArg();
  const [issue, sources, manifest] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "sources.json")),
    json(resolve(issueDir, "asset-manifest.json"))
  ]);
  const byId = new Map(sources.map((source) => [source.id, source]));
  for (const id of issue.sourceIds) {
    const source = byId.get(id);
    if (!source) throw new Error(`缺少来源: ${id}`);
    for (const key of ["project", "author", "originalUrl", "verifiedAt", "copyrightStatus"]) {
      if (!source[key]) throw new Error(`${id} 缺少署名字段 ${key}`);
    }
  }
  if (!issue.typography.license || !issue.typography.source) throw new Error("缺少字体许可或来源");
  for (const asset of manifest.assets) {
    if (!asset.creator || !asset.originalUrl || !asset.sourcePage || !asset.attribution || !asset.licenseStatus) throw new Error(`素材署名不完整: ${asset.id}`);
  }
  console.log("Attribution valid");
} catch (error) { fail(error); }
