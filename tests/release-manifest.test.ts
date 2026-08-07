import test from "node:test";
import assert from "node:assert/strict";
import { createReleaseManifest } from "../scripts/release-manifest.mjs";

test("release manifest factory remains local-only", () => {
  const manifest = createReleaseManifest({
    issueNumber: String(101),
    slug: "generic-handoff",
    title: "Test publication",
    theme: "Generic theme"
  }, {
    qaStatus: "pass",
    publicAssetsReady: true,
    publicationStatus: "published"
  });
  assert.equal(manifest.publicationStatus, "local-only");
  assert.equal(manifest.publicAssetsReady, false);
});
