import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("design steps and confirmations recheck research routes and material distribution", async () => {
  for (const name of ["build-design-review.mjs", "build-design-execution.mjs", "update-workflow-state.mjs"]) {
    const script = await readFile(new URL(`../scripts/${name}`, import.meta.url), "utf8");
    assert.match(script, /validate-research-routes\.mjs/);
    assert.match(script, /check-medium-distribution\.mjs/);
  }
});
