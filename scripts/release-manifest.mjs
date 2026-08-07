import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export function createReleaseManifest(issue, options = {}) {
  return {
    issueNumber: issue.issueNumber,
    slug: issue.slug,
    title: issue.title,
    theme: issue.theme,
    entryFile: "index.html",
    qaStatus: options.qaStatus ?? "pending",
    publicationStatus: "local-only",
    assetsVerified: options.assetsVerified ?? false,
    fontLicensesVerified: options.fontLicensesVerified ?? false,
    publicAssetsReady: false,
    createdAt: options.createdAt ?? new Date().toISOString(),
    publisherNotes: options.publisherNotes
      ?? "Local editorial handoff only. A separate publisher skill must re-check public asset permissions before any release."
  };
}

export async function writeReleaseManifest(issueDir, outputDir, issue, options = {}) {
  const sourcePath = resolve(issueDir, "release-manifest.json");
  let previous = {};
  try {
    previous = JSON.parse(await readFile(sourcePath, "utf8"));
  } catch {
    // First local build has no previous handoff state.
  }
  const manifest = createReleaseManifest(issue, { ...previous, ...options });
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await writeFile(sourcePath, text);
  if (outputDir) await writeFile(resolve(outputDir, "release-manifest.json"), text);
  return manifest;
}
