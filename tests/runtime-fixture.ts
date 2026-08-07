import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

export async function createRuntimeFixture(mode: "system-test" | "editorial-prototype" = "system-test") {
  const directory = await mkdtemp(resolve(tmpdir(), "denpa-skill-test-"));
  await mkdir(resolve(directory, "assets"), { recursive: true });
  await sharp({ create: { width: 64, height: 48, channels: 3, background: "#808080" } })
    .png()
    .toFile(resolve(directory, "assets", "sample.png"));
  const imageBuffer = await (await import("node:fs/promises")).readFile(resolve(directory, "assets", "sample.png"));

  const issue = {
    issueNumber: "000",
    issueMode: mode,
    slug: mode,
    title: "Test publication",
    theme: "Generic visual study",
    proposition: "A temporary record used only while automated checks are running.",
    palette: { primary: "#111111", secondary: "#F5F5F5" },
    typography: { display: "serif", body: "sans-serif", metadata: "monospace", license: "system-font", source: "local-system" },
    publicationMode: "private-study",
    sourceIds: ["source-a"],
    createdAt: new Date().toISOString()
  };
  const art = {
    issueNumber: "000",
    designPackageId: "test-package",
    referenceMechanismIds: ["test-mechanism"],
    prototypeEntry: "prototype.html",
    theme: issue.theme,
    proposition: issue.proposition,
    displayTypeface: "serif",
    fontLicense: "system-font",
    titleTreatment: "A generic title treatment for temporary validation.",
    colors: [{ name: "dark", hex: "#111111" }, { name: "light", hex: "#F5F5F5" }],
    colorRatio: "semantic",
    backgroundTextRules: "Use the dark color for text on the light background.",
    grid: "responsive grid",
    density: "varied density",
    imageCrop: "retain aspect ratio",
    captions: "fact fields only",
    motion: ["none"],
    forbiddenMotion: ["continuous motion"],
    motionPurpose: "Keep the temporary page static and preserve reading order.",
    reducedMotionBehavior: "Render every temporary element in its final visible state.",
    pageRhythm: ["entry", "sequence", "ending"],
    desktop: "Use a responsive image sequence with clear hierarchy.",
    mobile: "Reorder the sequence for a narrow reading width.",
    visualMetaphor: "A neutral temporary arrangement used by tests.",
    derivation: ["image hierarchy", "grid alignment", "responsive order"]
  };
  const sources = [{
    id: "source-a",
    project: "Generic source",
    author: "Generic creator",
    year: "n/a",
    field: "Fine Art / Art Publication",
    discoveryUrl: "https://example.test/discovery",
    originalUrl: "https://example.test/original",
    opened: true,
    visualSeen: true,
    motionSeen: false,
    copyrightStatus: "original",
    verificationStatus: "verified",
    verifiedAt: "2026-08-05"
  }];
  const assetManifest = {
    issueNumber: "000",
    generatedAt: new Date().toISOString(),
    assets: [{
      id: "asset-a",
      workId: "work-a",
      localPath: "assets/sample.png",
      originalUrl: "https://example.test/original",
      sourcePage: "https://example.test/source",
      creator: "Generic creator",
      workTitle: "Generic work",
      year: "n/a",
      mediaType: "image/png",
      role: "evidence",
      sourceId: "source-a",
      alt: "Neutral gray temporary test image",
      width: 64,
      height: 48,
      aspectRatio: 4 / 3,
      captureMethod: "generated temporary fixture",
      capturedAt: new Date().toISOString(),
      licenseStatus: "original",
      publicationPermission: "private-study-only",
      attribution: "Temporary automated fixture",
      cropNotes: "No crop applied",
      usedInSections: ["segment-a"],
      sha256: createHash("sha256").update(imageBuffer).digest("hex"),
      perceptualHash: "b".repeat(16)
    }]
  };

  const layoutPlan = { issueNumber: "000", generatedAt: new Date().toISOString(), readingOrder: ["segment-a"], segments: [], desktopStrategy: "generic", mobileStrategy: "generic", layoutGate: "complete-before-page-generation" };
  for (const [name, value] of Object.entries({ "issue.json": issue, "art-direction.json": art, "sources.json": sources, "asset-manifest.json": assetManifest, "layout-plan.json": layoutPlan })) {
    await writeFile(resolve(directory, name), `${JSON.stringify(value, null, 2)}\n`);
  }

  return {
    directory,
    issue,
    art,
    sources,
    assetManifest,
    layoutPlan,
    cleanup: () => rm(directory, { recursive: true, force: true })
  };
}
