import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { fail, issueArg, json } from "./common.mjs";
import { loadManifest, localAssetPath, sha256 } from "./asset-common.mjs";
import { readWorkflowState, isFormalIssue } from "./phase-gate.mjs";
import { isSystemTest } from "./issue-mode.mjs";

const sameSet = (left, right) => left.size === right.size && [...left].every((value) => right.has(value));

try {
  const issueDir = issueArg();
  const [issue, manifest, sources] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    loadManifest(issueDir),
    json(resolve(issueDir, "sources.json"))
  ]);
  if (manifest.issueNumber !== issue.issueNumber) throw new Error("Asset manifest issue number does not match issue.json");
  if (!manifest.assets.length) throw new Error("asset-manifest.json must contain images");

  const sourceIds = new Set(sources.map((source) => source.id));
  const hashes = new Map();
  const roles = new Set(["hero", "detail", "sequence", "comparison", "evidence", "context"]);
  const formalCaptureKinds = new Set(["image-download", "image-element", "video-frame"]);
  const captureArtifacts = existsSync(resolve(issueDir, "capture-artifacts.json"))
    ? JSON.parse(await readFile(resolve(issueDir, "capture-artifacts.json"), "utf8")).artifacts ?? []
    : [];
  const artifactById = new Map(captureArtifacts.map((artifact) => [artifact.id, artifact]));

  for (const asset of manifest.assets) {
    if (!roles.has(asset.role)) throw new Error(`Unknown asset role: ${asset.id}`);
    if (!sourceIds.has(asset.sourceId) && !isSystemTest(issue)) throw new Error(`Missing sourceId for asset: ${asset.id}`);
    new URL(asset.originalUrl);
    new URL(asset.sourcePage);
    if (/^https?:/i.test(asset.localPath) || /^https?:/i.test(asset.webPath ?? "")) throw new Error(`Remote image path is not allowed: ${asset.id}`);

    const input = localAssetPath(issueDir, asset.localPath);
    const buffer = await readFile(input);
    const hash = sha256(buffer);
    if (hash !== asset.sha256) throw new Error(`File digest does not match manifest: ${asset.id}`);
    if (hashes.has(hash)) throw new Error(`Duplicate image file: ${asset.id} and ${hashes.get(hash)}`);
    hashes.set(hash, asset.id);

    const metadata = await sharp(input, { failOn: "error" }).metadata();
    if (!metadata.width || !metadata.height) throw new Error(`Image cannot be decoded: ${asset.id}`);
    if (metadata.width !== asset.width || metadata.height !== asset.height) throw new Error(`Recorded dimensions do not match: ${asset.id}`);
    if (Math.abs(asset.width / asset.height - asset.aspectRatio) > 0.01) throw new Error(`Recorded aspect ratio does not match: ${asset.id}`);
    if (!asset.alt?.trim()) throw new Error(`Missing alt text: ${asset.id}`);
    if (!asset.attribution || !asset.cropNotes || !asset.usedInSections?.length) throw new Error(`Incomplete attribution, crop, or placement record: ${asset.id}`);
    if (asset.status === "formal") {
      if (!formalCaptureKinds.has(asset.captureKind)) throw new Error(`Formal Asset must be a Work image or video frame, not page evidence: ${asset.id}`);
      new URL(asset.sourceMediaUrl);
      if (!/^https?:/i.test(asset.sourceMediaUrl)) throw new Error(`Formal Asset source media must be an http(s) URL: ${asset.id}`);
      if (asset.captureKind === "video-frame" && (!Number.isFinite(asset.frameTimeSeconds) || asset.frameTimeSeconds < 0)) throw new Error(`Video frame is missing a valid timestamp: ${asset.id}`);
      if (asset.captureKind !== "video-frame" && asset.frameTimeSeconds !== undefined) throw new Error(`Only video frames may record frameTimeSeconds: ${asset.id}`);
      const artifact = artifactById.get(asset.id);
      if (!artifact) throw new Error(`Formal Asset lacks its capture-artifacts.json receipt: ${asset.id}`);
      if (artifact.captureKind !== asset.captureKind || artifact.localPath !== asset.localPath || artifact.sourceMediaUrl !== asset.sourceMediaUrl) throw new Error(`Formal Asset capture receipt does not match manifest: ${asset.id}`);
      if (asset.captureKind === "video-frame" && Math.abs(artifact.frameTimeSeconds - asset.frameTimeSeconds) > 0.01) throw new Error(`Formal Asset video timestamp does not match capture receipt: ${asset.id}`);
    }

    if (asset.webPath) {
      const web = localAssetPath(issueDir, asset.webPath);
      const webMeta = await sharp(web, { failOn: "error" }).metadata();
      if (!webMeta.width || !webMeta.height) throw new Error(`Web image cannot be decoded: ${asset.id}`);
      if (webMeta.width > asset.width || webMeta.height > asset.height) throw new Error(`Web image was enlarged beyond the original: ${asset.id}`);
    } else if (isFormalIssue(issue)) {
      throw new Error(`Formal asset is missing webPath: ${asset.id}`);
    }

    if (asset.mediaType !== "image/svg+xml" && asset.role === "hero" && (asset.width < 640 || asset.height < 480)) {
      throw new Error(`Hero image is too small for large display: ${asset.id}`);
    }
  }

  if (isFormalIssue(issue)) {
    const formalAssets = manifest.assets.filter((asset) => asset.status === "formal");
    if (formalAssets.length < 8 || formalAssets.length > 12) throw new Error(`Formal issue requires 8-12 formal images; found ${formalAssets.length}`);
    const workflow = await readWorkflowState(issueDir);
    const formal = new Set(workflow.formalAssetIds);
    const manifestIds = new Set(formalAssets.map((asset) => asset.id));
    if (formal.size && !sameSet(formal, manifestIds)) throw new Error("Workflow formal Asset IDs and manifest Asset IDs differ");
    for (const asset of formalAssets) {
      if (!asset.sourceImageSha256 || !asset.sourceAssetId || !asset.discoveryRoute || !asset.selectionRationale || !asset.evidenceIds?.length || !asset.dedupe || !asset.captureKind || !asset.sourceMediaUrl) throw new Error(`Formal Asset lacks mandatory provenance: ${asset.id}`);
      if (asset.dedupe.exactDuplicate || asset.dedupe.nearDuplicate) throw new Error(`Formal Asset was marked as duplicate: ${asset.id}`);
    }
    for (const folder of ["originals", "web", "thumbnails"]) {
      const path = localAssetPath(issueDir, `assets/${folder}`);
      if (!await stat(path).then((value) => value.isDirectory()).catch(() => false)) throw new Error(`Missing asset directory: assets/${folder}`);
    }
  }

  console.log(`Assets valid: ${manifest.assets.length}`);
} catch (error) {
  fail(error);
}
