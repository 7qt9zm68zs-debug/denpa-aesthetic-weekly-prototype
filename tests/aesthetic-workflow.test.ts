import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createCanvas } from "./test-canvas-helper";
import { assertWorkflowStatus, STATUSES } from "../scripts/phase-gate.mjs";
import { screenshotColorMetrics } from "../scripts/color-metrics.mjs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import workflowSchema from "../schemas/workflow-state.schema.json" with { type: "json" };
import curationSchema from "../schemas/curation-map.schema.json" with { type: "json" };
import designPackageSchema from "../schemas/design-package.schema.json" with { type: "json" };
import aestheticReviewSchema from "../schemas/aesthetic-review.schema.json" with { type: "json" };

test("formal workflow exposes evidence, material, design, and prototype gates", () => {
  assert.deepEqual(STATUSES, ["awaiting-theme-confirmation", "preparing-materials", "awaiting-material-confirmation", "preparing-design-research", "awaiting-art-direction-confirmation", "preparing-prototype", "awaiting-prototype-confirmation", "approved-for-layout"]);
  assert.doesNotThrow(() => assertWorkflowStatus({ status: "awaiting-theme-confirmation" }, "awaiting-theme-confirmation", "fixture"));
  assert.doesNotThrow(() => assertWorkflowStatus({ status: "preparing-materials", selectedThemeId: "T1" }, "preparing-materials", "fixture"));
  assert.throws(() => assertWorkflowStatus({ status: "preparing-materials", selectedThemeId: null }, "preparing-materials", "fixture"));
  assert.doesNotThrow(() => assertWorkflowStatus({ status: "approved-for-layout", selectedThemeId: "T1", formalAssetIds: Array.from({ length: 8 }, (_, i) => `A${i}`), selectedDesignPackageId: "DP1" }, "approved-for-layout", "fixture"));
});

test("workflow, curation, and complete design-package schemas compile", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  for (const schema of [workflowSchema, curationSchema, designPackageSchema]) assert.doesNotThrow(() => ajv.compile(schema));
});

test("visual QA requires all ten frontend review checks with evidence", () => {
  const requiredChecks = ["notGenericSaas", "noRepeatedCardMonoculture", "decorationThemeBound", "firstViewportExpressesTheme", "titleExpressesTheme", "referenceMechanismsTraceable", "notReferenceReskin", "prototypesStructurallyDistinct", "mobileRecomposed", "secondRoundChanged"];
  const hardChecks = new Set(aestheticReviewSchema.properties.hardChecks.required);
  const evidenceChecks = new Set(aestheticReviewSchema.properties.visualEvidence.required);
  for (const check of requiredChecks) {
    assert.equal(hardChecks.has(check), true, `${check} missing from hardChecks`);
    assert.equal(evidenceChecks.has(check), true, `${check} missing from visualEvidence`);
  }
});

test("design execution lets editorial entries end with their actual content", async () => {
  const generator = await readFile(new URL("../scripts/build-design-execution.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(generator, /\.entry\{[^}]*min-height:/);
  assert.doesNotMatch(generator, /\.entry figure\{[^}]*min-height:/);
  assert.doesNotMatch(generator, /\.note\{[^}]*min-height:/);
});

test("color metrics report lightness and chroma from rendered pixels", async () => {
  const buffer = await createCanvas();
  const metrics = await screenshotColorMetrics(buffer);
  assert.ok(metrics.meanLightness > 0);
  assert.ok(metrics.lightnessStdDev >= 0);
  assert.ok(metrics.meanChroma >= 0);
  assert.equal(Array.isArray(metrics.verticalSequence), true);
});
