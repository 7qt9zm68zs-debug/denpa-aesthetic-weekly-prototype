import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createRoutePlan } from "../scripts/research-seed.mjs";

const skillRoot = resolve(".");

function work(id: string, field: string, discoveryRoute: string) {
  return { id, field, discoveryRoute };
}

async function fixture(options: { offPlan?: boolean; oneDomain?: boolean; missingObservationRoute?: string } = {}) {
  const dir = await mkdtemp(resolve(tmpdir(), "denpa-route-conformance-"));
  const issueNumber = "000";
  const plan = createRoutePlan("b".repeat(64), issueNumber);
  const works: ReturnType<typeof work>[] = [];
  const routes = plan.routes.map((route) => {
    const fields = options.offPlan && route.routeId === "route-a"
      ? ["architecture", route.domainOrder[1]]
      : options.oneDomain && route.routeId === "route-a"
        ? [route.domainOrder[0]]
        : [route.domainOrder[0], route.domainOrder[1]];
    const candidateOrder = fields.map((field, index) => `${route.routeId}-${index + 1}`);
    works.push(...candidateOrder.map((id, index) => work(id, fields[index], route.routeId)));
    return {
      routeId: route.routeId,
      fingerprint: route.fingerprint,
      queries: ["broad source query"],
      visitedUrls: ["https://example.test/source"],
      candidateOrder,
      accepted: candidateOrder.map((workId) => ({ workId, reason: "inspected source and visible work" }))
    };
  });
  const evidenceRecords = works.map((item) => ({ evidenceId: `evidence-${item.id}`, workId: item.id }));
  const observations = evidenceRecords
    .filter((record) => options.missingObservationRoute ? !record.workId.startsWith(options.missingObservationRoute) : true)
    .map((record) => ({ evidenceId: record.evidenceId }));
  await Promise.all([
    writeFile(resolve(dir, "issue.json"), JSON.stringify({ issueNumber })),
    writeFile(resolve(dir, "research-route-plan.json"), JSON.stringify(plan)),
    writeFile(resolve(dir, "research-route-execution.json"), JSON.stringify({ issueNumber, routes })),
    writeFile(resolve(dir, "work-records.json"), JSON.stringify(works)),
    writeFile(resolve(dir, "blind-research-state.json"), JSON.stringify({ issueNumber, observations })),
    writeFile(resolve(dir, "evidence-records.json"), JSON.stringify({ issueNumber, records: evidenceRecords }))
  ]);
  return dir;
}

function run(dir: string) {
  return spawnSync(process.execPath, [resolve("scripts", "validate-research-routes.mjs"), "--issue", dir], { cwd: skillRoot, encoding: "utf8" });
}

test("route conformance rejects an off-plan field instead of treating it as a planned domain", async () => {
  const dir = await fixture({ offPlan: true });
  try {
    const result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /route-a uses off-plan candidate field architecture/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("route conformance requires explicit stops when a route cannot cover two planned domains", async () => {
  const dir = await fixture({ oneDomain: true });
  try {
    const result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /covered only 1 planned domain/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("route conformance permits a bounded route stop only when every unfilled planned domain is recorded", async () => {
  const dir = await fixture({ oneDomain: true });
  try {
    const plan = JSON.parse(await readFile(resolve(dir, "research-route-plan.json"), "utf8"));
    const execution = JSON.parse(await readFile(resolve(dir, "research-route-execution.json"), "utf8"));
    const route = plan.routes.find((item: { routeId: string }) => item.routeId === "route-a");
    const actual = execution.routes.find((item: { routeId: string }) => item.routeId === "route-a");
    actual.domainStops = route.domainOrder.slice(1).map((domain: string) => ({
      domain,
      outcome: "no-valid-candidate",
      stopReason: "unverifiable",
      reason: "No inspectable work passed source verification."
    }));
    await writeFile(resolve(dir, "research-route-execution.json"), JSON.stringify(execution));
    const result = run(dir);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("route conformance accepts two planned fields per route and observations from all routes", async () => {
  const dir = await fixture();
  try {
    const result = run(dir);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("route conformance requires blind observations from each isolated route", async () => {
  const dir = await fixture({ missingObservationRoute: "route-c" });
  try {
    const result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /lacks an observation\/evidence record from route-c/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
