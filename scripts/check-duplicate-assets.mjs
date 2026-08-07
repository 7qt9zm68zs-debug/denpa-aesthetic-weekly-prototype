import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { readHistoryIndex } from "./history-reader.mjs";

function distance(a, b) {
  let value = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (value) {
    count += Number(value & 1n);
    value >>= 1n;
  }
  return count;
}

try {
  const issueDir = issueArg();
  const manifest = await json(resolve(issueDir, "asset-manifest.json"));
  const history = await readHistoryIndex("image-comparison", manifest.issueNumber);
  const historicalHashes = new Set(history.filter((item) => item.kind === "exact").map((item) => item.value));
  const historicalPerceptual = history.filter((item) => item.kind === "perceptual").map((item) => item.value);
  const seen = [];
  const sourceUrls = new Map();
  const sourceHashes = new Map();
  for (const asset of manifest.assets) {
    if (historicalHashes.has(asset.sha256)) throw new Error(`Exact image already used: ${asset.id}`);
    if (historicalPerceptual.some((hash) => distance(hash, asset.perceptualHash) <= 6)) throw new Error(`Near-duplicate historical image: ${asset.id}`);
    if (seen.some((hash) => distance(hash, asset.perceptualHash) <= 4)) throw new Error(`Near-duplicate image inside issue: ${asset.id}`);
    if (asset.originalUrl && sourceUrls.has(asset.originalUrl)) throw new Error(`Same source image reused as separate Asset: ${sourceUrls.get(asset.originalUrl)} / ${asset.id}`);
    if (asset.sourceImageSha256 && sourceHashes.has(asset.sourceImageSha256)) throw new Error(`Same sourceImageSha256 reused: ${sourceHashes.get(asset.sourceImageSha256)} / ${asset.id}`);
    if (asset.originalUrl) sourceUrls.set(asset.originalUrl, asset.id);
    if (asset.sourceImageSha256) sourceHashes.set(asset.sourceImageSha256, asset.id);
    seen.push(asset.perceptualHash);
  }
  console.log(`Duplicate asset history valid: ${manifest.assets.length} assets`);
} catch (error) {
  fail(error);
}
