import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createRuntimeFixture } from "./runtime-fixture";

test("Astro builds from an explicit temporary issue path", async () => {
  const fixture = await createRuntimeFixture();
  const output = await mkdtemp(resolve(tmpdir(), "denpa-build-output-"));
  try {
    const cli = resolve("node_modules/astro/bin/astro.mjs");
    const result = spawnSync(process.execPath, [cli, "build", "--outDir", output], {
      cwd: resolve("."),
      env: { ...process.env, DENPA_ISSUE_PATH: fixture.directory },
      encoding: "utf8"
    });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(existsSync(resolve(output, "index.html")), true);
  } finally {
    await fixture.cleanup();
    await rm(output, { recursive: true, force: true });
    await rm(resolve(".astro"), { recursive: true, force: true });
  }
});
