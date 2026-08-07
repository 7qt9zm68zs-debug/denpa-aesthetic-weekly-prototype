import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

test("required generic entry points exist and bundled issues do not", () => {
  for (const path of ["scripts/build-issue.mjs", "scripts/run-visual-qa.mjs", "scripts/check-skill-purity.mjs", "src/pages/index.astro"]) {
    assert.equal(existsSync(resolve(path)), true, path);
  }
  for (const path of ["examples", "docs", "templates"]) assert.equal(existsSync(resolve(path)), false, path);
});
