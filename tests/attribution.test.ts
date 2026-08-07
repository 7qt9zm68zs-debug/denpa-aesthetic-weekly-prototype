import test from "node:test";
import assert from "node:assert/strict";
import { assertSources } from "../src/lib/sourcePolicy";

const source = {
  id: "source-a",
  project: "Generic project",
  author: "Generic creator",
  opened: true,
  visualSeen: true,
  copyrightStatus: "original",
  verificationStatus: "verified"
};

test("missing source records stop validation", () => {
  assert.throws(() => assertSources(["source-a", "source-b"], [source]), /source-b/);
});

test("multiple works by one creator are not rejected mechanically", () => {
  assert.doesNotThrow(() => assertSources(["source-a", "source-b"], [source, { ...source, id: "source-b", project: "Second generic project" }]));
});
