import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import sharp from "sharp";
import { fail, issueArg } from "./common.mjs";
import { localAssetPath, relativeAssetPath } from "./asset-common.mjs";
import { sha256 } from "./asset-common.mjs";
import { isSystemTest } from "./issue-mode.mjs";
import { sourceDomain, sourceFingerprint } from "./source-diversity.mjs";

async function perceptualHash(path) {
  const { data } = await sharp(path, { failOn: "none" })
    .greyscale()
    .resize(9, 8, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let bits = "";
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      bits += data[row * 9 + col] > data[row * 9 + col + 1] ? "1" : "0";
    }
  }
  return BigInt(`0b${bits}`).toString(16).padStart(16, "0");
}

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

try {
  const issueDir = issueArg();
  const manifest = JSON.parse(await readFile(resolve(issueDir, "asset-manifest.json"), "utf8"));
  const issue = JSON.parse(await readFile(resolve(issueDir, "issue.json"), "utf8"));
  const assetRoot = resolve(issueDir, "assets");
  const folders = ["originals", "web", "thumbnails", "cover", "cases", "color", "type"];
  await Promise.all(folders.map((folder) => mkdir(resolve(assetRoot, folder), { recursive: true })));

  for (const asset of manifest.assets) {
    const input = localAssetPath(issueDir, asset.localPath);
    const inputBuffer = await readFile(input);
    const metadata = await sharp(input, { failOn: "none" }).metadata();
    const width = metadata.width ?? asset.width;
    const height = metadata.height ?? asset.height;
    if (!width || !height) throw new Error(`无法读取图片宽高: ${asset.id}`);
    asset.width = width;
    asset.height = height;
    asset.aspectRatio = Number((width / height).toFixed(6));
    const stem = basename(asset.id, extname(asset.id));
    const webPath = resolve(assetRoot, "web", `${stem}.webp`);
    const thumbnailPath = resolve(assetRoot, "thumbnails", `${stem}.webp`);
    await sharp(input, { failOn: "none" })
      .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(webPath);
    await sharp(input, { failOn: "none" })
      .resize({ width: 420, height: 300, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76 })
      .toFile(thumbnailPath);
    asset.webPath = relativeAssetPath(issueDir, webPath);
    asset.thumbnailPath = relativeAssetPath(issueDir, thumbnailPath);
    const processed = await sharp(webPath).metadata();
    asset.processedWidth = processed.width;
    asset.processedHeight = processed.height;
    asset.sha256 = sha256(inputBuffer);
    asset.perceptualHash = await perceptualHash(input);
    asset.sourceDomain = sourceDomain(asset.sourcePage || asset.originalUrl);
    asset.sourcePagePath = sourceFingerprint(asset.sourcePage || asset.originalUrl);
    asset.discoveryRoute = asset.discoveryRoute || "official-project-or-institution-page";
  }
  manifest.generatedAt = new Date().toISOString();
  await writeFile(resolve(issueDir, "asset-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Processed ${manifest.assets.length} assets for ${isSystemTest(issue) ? "system test" : issue.publicationMode}`);
} catch (error) { fail(error); }
