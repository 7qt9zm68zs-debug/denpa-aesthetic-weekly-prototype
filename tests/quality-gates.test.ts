import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createChallenge } from "../scripts/workflow-records.mjs";
import { ensureResearchSeed, finalizeRouteExecution } from "../scripts/research-seed.mjs";

test("theme gate requires a seeded route plan, execution trace, blind state, and evidence registry", async () => {
  const dir = await mkdtemp(resolve(tmpdir(), "denpa-quality-gate-"));
  try {
    const issueNumber = ["0", "0", "5"].join("");
    await writeFile(resolve(dir, "topic-proposals.json"), "{}");
    await assert.rejects(() => createChallenge(dir, issueNumber, "theme", ["topic-proposals.json"], { themeIds: ["t01"] }), /research-seed/);
    const seed = await ensureResearchSeed(dir, issueNumber);
    const plan = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(dir, "research-route-plan.json"), "utf8"));
    await finalizeRouteExecution(dir, { issueNumber, routes: plan.routes.map((route) => ({ routeId: route.routeId, fingerprint: route.fingerprint, queries: ["broad query"], visitedUrls: ["https://example.test/source"], candidateOrder: ["work-a"] })) }, { historyPath: resolve(dir, "route-history.json") });
    await writeFile(resolve(dir, "blind-research-state.json"), JSON.stringify({ issueNumber, status: "complete", derivedAfterResearch: true, observations: [{ evidenceId: "e01" }, { evidenceId: "e02" }, { evidenceId: "e03" }] }));
    await writeFile(resolve(dir, "evidence-records.json"), JSON.stringify({ issueNumber, records: [{ evidenceId: "e01" }, { evidenceId: "e02" }, { evidenceId: "e03" }] }));
    const challenge = await createChallenge(dir, issueNumber, "theme", ["topic-proposals.json"], { themeIds: ["t01"] });
    assert.match(challenge.confirmationNumber, /^[A-F0-9]{6}$/);
    assert.equal(seed.algorithm, "sha256-seeded-route-plan-v1");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
