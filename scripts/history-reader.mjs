import { readFile, readdir, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import sharp from "sharp";

const catalogPath = resolve("D:/DenpaVisualIndex/catalog.json");
const issuesRoot = resolve("D:/DenpaVisualIndex/issues");
const allowedPurposes = new Set(["theme-comparison", "work-comparison", "image-comparison"]);

async function filesystemHistory() {
  const entries = await readdir(issuesRoot, { withFileTypes: true });
  const output = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const issueDir = resolve(issuesRoot, entry.name);
    let manifest;
    try { manifest = JSON.parse((await readFile(resolve(issueDir, "asset-manifest.json"), "utf8")).replace(/^\uFEFF/, "")); } catch { continue; }
    for (const asset of manifest.assets ?? []) {
      const candidates = [asset.localPath, asset.thumbnailPath, asset.webPath].filter(Boolean).map((item) => resolve(issueDir, item));
      let target = null;
      for (const candidate of candidates) { try { if ((await stat(candidate)).isFile()) { target = candidate; break; } } catch {} }
      if (!target) continue;
      const bytes = await readFile(target); const sha = asset.sha256 || createHash("sha256").update(bytes).digest("hex");
      let perceptualHash = asset.perceptualHash;
      if (!perceptualHash) {
        try {
          const { data } = await sharp(target, { failOn: "none" }).greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
          let bits = ""; for (let row = 0; row < 8; row += 1) for (let col = 0; col < 8; col += 1) bits += data[row * 9 + col] > data[row * 9 + col + 1] ? "1" : "0";
          perceptualHash = BigInt(`0b${bits}`).toString(16).padStart(16, "0");
        } catch {}
      }
      output.push({ issueNumber: manifest.issueNumber ?? entry.name, kind: "exact", value: sha });
      if (perceptualHash) output.push({ issueNumber: manifest.issueNumber ?? entry.name, kind: "perceptual", value: perceptualHash });
    }
  }
  return output;
}

export async function readHistoryIndex(purpose, excludeIssueNumber = null) {
  if (!allowedPurposes.has(purpose)) throw new Error(`Unsupported history purpose: ${purpose}`);
  const catalog = JSON.parse((await readFile(catalogPath, "utf8")).replace(/^\uFEFF/, ""));
  const issues = (Array.isArray(catalog.issues) ? catalog.issues : []).filter((issue) => issue.issueNumber !== excludeIssueNumber);

  if (purpose === "theme-comparison") {
    return issues.map((issue) => ({
      issueNumber: issue.issueNumber,
      themeTitle: issue.themeTitle,
      aliases: issue.aliases ?? [],
      normalizedThemeId: issue.normalizedThemeId,
      centralQuestion: issue.centralQuestion,
      primaryDimension: issue.primaryDimension
    }));
  }

  if (purpose === "work-comparison") {
    const catalogWorks = issues.flatMap((issue) => (issue.works ?? []).map((work) => ({
      issueNumber: issue.issueNumber,
      workId: work.workId,
      creator: work.creator,
      canonicalUrl: work.canonicalUrl,
      originalUrl: work.originalUrl
    })));
    const filesystemWorks = [];
    for (const entry of await readdir(issuesRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const issueDir = resolve(issuesRoot, entry.name);
    try {
      const manifest = JSON.parse((await readFile(resolve(issueDir, "asset-manifest.json"), "utf8")).replace(/^\uFEFF/, ""));
      if (String(manifest.issueNumber) === String(excludeIssueNumber)) continue;
    } catch {}
    for (const name of ["work-records.json", "works.json"]) {
        try {
          const parsed = JSON.parse((await readFile(resolve(issueDir, name), "utf8")).replace(/^\uFEFF/, ""));
          const list = Array.isArray(parsed) ? parsed : parsed.works ?? [];
          filesystemWorks.push(...list.map((work) => ({ issueNumber: entry.name, workId: work.id ?? work.workId, creator: work.creator, canonicalUrl: work.canonicalUrl ?? work.originalSource ?? work.originalUrl, originalUrl: work.originalSource ?? work.originalUrl ?? work.canonicalUrl })));
          break;
        } catch {}
      }
    }
    const seen = new Set(catalogWorks.map((item) => `${item.issueNumber}:${item.workId}`));
    return [...catalogWorks, ...filesystemWorks.filter((item) => !seen.has(`${item.issueNumber}:${item.workId}`))];
  }

  const catalogImages = issues.flatMap((issue) => [
    ...(issue.assetHashes ?? []).map((value) => ({ issueNumber: issue.issueNumber, kind: "exact", value })),
    ...(issue.imagePerceptualHashes ?? []).map((value) => ({ issueNumber: issue.issueNumber, kind: "perceptual", value }))
  ]);
  const filesystemImages = (await filesystemHistory()).filter((item) => item.issueNumber !== excludeIssueNumber);
  const seen = new Set(catalogImages.map((item) => `${item.kind}:${item.value}`));
  return [...catalogImages, ...filesystemImages.filter((item) => !seen.has(`${item.kind}:${item.value}`))];
}
