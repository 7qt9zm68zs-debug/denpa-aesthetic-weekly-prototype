import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";

try {
  const issueDir = issueArg();
  const [sources, manifest] = await Promise.all([
    json(resolve(issueDir, "sources.json")),
    json(resolve(issueDir, "asset-manifest.json"))
  ]);
  for (const source of sources) {
    for (const key of ["discoveryUrl", "originalUrl"]) {
      const url = new URL(source[key]);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error(`${source.id} 的 ${key} 不是 HTTP(S)`);
    }
  }
  for (const asset of manifest.assets) {
    for (const key of ["originalUrl", "sourcePage"]) {
      const url = new URL(asset[key]);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error(`${asset.id} 的 ${key} 不是 HTTP(S)`);
    }
  }
  console.log(`Link syntax valid: ${sources.length} records`);
} catch (error) { fail(error); }
