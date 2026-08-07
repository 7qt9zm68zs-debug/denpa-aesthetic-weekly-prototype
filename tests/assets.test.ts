import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createRuntimeFixture } from "./runtime-fixture";

test("runtime asset fixture remains local and preserves dimensions", async () => {
  const fixture = await createRuntimeFixture();
  try {
    const manifest = JSON.parse(await readFile(resolve(fixture.directory, "asset-manifest.json"), "utf8"));
    const asset = manifest.assets[0];
    assert.equal(asset.localPath.startsWith("assets/"), true);
    assert.equal(/^https?:/i.test(asset.localPath), false);
    assert.ok(Math.abs(asset.width / asset.height - asset.aspectRatio) < 0.01);
  } finally {
    await fixture.cleanup();
  }
});
