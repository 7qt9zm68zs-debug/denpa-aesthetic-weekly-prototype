import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createChallenge, createReceipt, deriveWorkflow } from "../scripts/workflow-records.mjs";
import { ensureResearchSeed, finalizeRouteExecution } from "../scripts/research-seed.mjs";

async function themeInputs(dir) {
  const seed = await ensureResearchSeed(dir, "000");
  const plan = JSON.parse(await readFile(resolve(dir, "research-route-plan.json"), "utf8"));
  await finalizeRouteExecution(dir, { issueNumber: "000", routes: plan.routes.map((route) => ({ routeId: route.routeId, fingerprint: route.fingerprint, queries: ["query"], visitedUrls: ["https://example.test"], candidateOrder: [route.routeId] })) }, { historyPath: resolve(dir, "route-history.json") });
  await writeFile(resolve(dir, "blind-research-state.json"), JSON.stringify({ issueNumber: "000", status: "complete", derivedAfterResearch: true, observations: [{ evidenceId: "e1" }, { evidenceId: "e2" }, { evidenceId: "e3" }] }));
  await writeFile(resolve(dir, "evidence-records.json"), JSON.stringify({ issueNumber: "000", records: [{ evidenceId: "e1" }, { evidenceId: "e2" }, { evidenceId: "e3" }] }));
  await writeFile(resolve(dir, "topic-proposals.json"), JSON.stringify({ topics: ["t1", "t2", "t3"] }));
  return seed;
}
test("workflow has explicit theme, materials, structural direction, and prototype receipts", async () => {
  const dir = await mkdtemp(resolve(tmpdir(), "denpa-workflow-"));
  try {
    await themeInputs(dir);
    const theme = await createChallenge(dir, "000", "theme", ["topic-proposals.json"], { themeIds: ["t1", "t2", "t3"] });
    await createReceipt(dir, theme, `t2 ${theme.confirmationNumber}`, { themeId: "t2", designPackageId: null, materialReview: null, prototypeReview: null });
    assert.equal((await deriveWorkflow(dir, "000")).status, "preparing-materials");
    await writeFile(resolve(dir, "asset-manifest.json"), JSON.stringify({ assets: Array.from({ length: 8 }, (_, i) => ({ id: `a${i}`, status: "formal" })) }));
    const materials = await createChallenge(dir, "000", "materials", ["asset-manifest.json"], { materialReviews: ["approved"] });
    await createReceipt(dir, materials, `approved ${materials.confirmationNumber}`, { themeId: "t2", designPackageId: null, materialReview: "approved", prototypeReview: null });
    assert.equal((await deriveWorkflow(dir, "000")).status, "preparing-design-research");
    await writeFile(resolve(dir, "design-research-package.json"), JSON.stringify({ packages: [] }));
    const art = await createChallenge(dir, "000", "art-direction", ["design-research-package.json"], { designPackageIds: ["dp1", "dp2", "dp3"] });
    await createReceipt(dir, art, `dp2 ${art.confirmationNumber}`, { themeId: "t2", designPackageId: "dp2", materialReview: null, prototypeReview: null });
    assert.equal((await deriveWorkflow(dir, "000")).status, "preparing-prototype");
    await writeFile(resolve(dir, "design-execution-package.json"), JSON.stringify({ prototype: {} }));
    const prototype = await createChallenge(dir, "000", "prototype", ["design-execution-package.json"], { prototypeReviews: ["approved"] });
    await createReceipt(dir, prototype, `approved ${prototype.confirmationNumber}`, { themeId: "t2", designPackageId: null, materialReview: null, prototypeReview: "approved" });
    const state = await deriveWorkflow(dir, "000");
    assert.equal(state.status, "approved-for-layout"); assert.equal(state.formalAssetIds.length, 8); assert.equal(state.selectedDesignPackageId, "dp2");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
