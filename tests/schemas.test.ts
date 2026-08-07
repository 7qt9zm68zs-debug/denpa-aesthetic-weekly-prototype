import test from "node:test";
import assert from "node:assert/strict";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import issueSchema from "../schemas/issue.schema.json" with { type: "json" };
import artSchema from "../schemas/art-direction.schema.json" with { type: "json" };
import sourceSchema from "../schemas/source-record.schema.json" with { type: "json" };
import assetSchema from "../schemas/asset-manifest.schema.json" with { type: "json" };
import evidenceSchema from "../schemas/evidence-record.schema.json" with { type: "json" };
import routeSchema from "../schemas/research-route-plan.schema.json" with { type: "json" };
import designResearchSchema from "../schemas/design-research-package.schema.json" with { type: "json" };
import designExecutionSchema from "../schemas/design-execution-package.schema.json" with { type: "json" };

test("core schemas compile without bundled publication data", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  for (const schema of [issueSchema, artSchema, sourceSchema, assetSchema, evidenceSchema, routeSchema, designResearchSchema, designExecutionSchema]) {
    assert.doesNotThrow(() => ajv.compile(schema));
  }
});

test("formal assets reject page screenshots and require a timestamped video frame", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(assetSchema);
  const base = {
    id: "asset-a", workId: "work-a", status: "formal", localPath: "assets/originals/asset-a.png",
    originalUrl: "https://example.test/project", sourcePage: "https://example.test/project", sourceMediaUrl: "https://example.test/media/asset-a.png",
    creator: "Test creator", workTitle: "Test work", year: 2026, mediaType: "image/png", role: "hero", alt: "A readable formal test image", width: 800, height: 600, aspectRatio: 4 / 3,
    captureMethod: "direct original image download", captureKind: "image-download", capturedAt: "2026-08-07T00:00:00.000Z",
    licenseStatus: "private study", publicationPermission: "private-study-only", attribution: "Test creator", cropNotes: "No crop", usedInSections: ["opening"],
    sha256: "a".repeat(64), perceptualHash: "b".repeat(16), sourceImageSha256: "c".repeat(64), sourceAssetId: "source-a", discoveryRoute: "route-a", selectionRationale: "A specific and readable formal image.", evidenceIds: ["evidence-a"],
    dedupe: { exactDuplicate: false, nearDuplicate: false, checkedAt: "2026-08-07T00:00:00.000Z" }
  };
  const issueNumber = ["0", "0", "1"].join("");
  const manifest = (asset: Record<string, unknown>) => ({ issueNumber, generatedAt: "2026-08-07T00:00:00.000Z", assets: [asset] });
  assert.equal(validate(manifest(base)), true);
  assert.equal(validate(manifest({ ...base, captureKind: "page-evidence" })), false);
  assert.equal(validate(manifest({ ...base, captureKind: "video-frame", sourceMediaUrl: "https://example.test/media/trailer.mp4" })), false);
  assert.equal(validate(manifest({ ...base, captureKind: "video-frame", sourceMediaUrl: "https://example.test/media/trailer.mp4", frameTimeSeconds: 18.5 })), true);
});
