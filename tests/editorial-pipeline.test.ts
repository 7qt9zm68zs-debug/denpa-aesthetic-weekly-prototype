import test from "node:test";
import assert from "node:assert/strict";
import { validateIssueBundle } from "../src/lib/validateIssue";
import { createRuntimeFixture } from "./runtime-fixture";

test("editorial prototype uses the same generic bundle validation", async () => {
  const fixture = await createRuntimeFixture("editorial-prototype");
  try {
    assert.equal(fixture.issue.issueMode, "editorial-prototype");
    assert.doesNotThrow(() => validateIssueBundle(fixture.directory, fixture.issue, fixture.art, fixture.sources, fixture.assetManifest));
  } finally {
    await fixture.cleanup();
  }
});
