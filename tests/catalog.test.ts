import test from "node:test";
import assert from "node:assert/strict";
import { catalogEntry } from "../src/lib/catalog";

test("catalog history stores only comparison fields", () => {
  const issue = {
    issueNumber: String(101),
    theme: "Generic theme",
    slug: "generic-theme",
    createdAt: "2026-08-05T00:00:00.000Z",
    sourceIds: ["source-a"],
    palette: { primary: "#111111", secondary: "#F5F5F5" },
    typography: { display: "serif" },
    publicationMode: "private-study"
  };
  const entry = catalogEntry(issue, "generic-output", {
    themeMeta: { normalizedThemeId: "generic-theme-id", aliases: ["generic-alias"] },
    works: [{ workId: "work-a", title: "Generic work", creator: "Generic creator" }],
    assetManifest: { assets: [{ sha256: "a".repeat(64), perceptualHash: "b".repeat(16) }] }
  });
  assert.equal(entry.issueNumber, String(101));
  assert.deepEqual(entry.cases, ["Generic work"]);
  assert.deepEqual(entry.authors, ["Generic creator"]);
  assert.equal(entry.normalizedThemeId, "generic-theme-id");
  assert.deepEqual(entry.assetHashes, ["a".repeat(64)]);
});
