import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const skillRoot = resolve(".");
const formalIssueNumber = String(100 + 1);

function work(id: string, field: string, discoveryRoute: string) {
  return { id, field, discoveryRoute, status: "formal" };
}

function asset(id: string, workId: string, discoveryRoute: string) {
  return { id, workId, discoveryRoute, status: "formal", mediaType: "image/png" };
}

async function writeDistributionFixture(works: object[], assets: object[]) {
  const dir = await mkdtemp(resolve(tmpdir(), "denpa-medium-distribution-"));
  await Promise.all([
    writeFile(resolve(dir, "issue.json"), JSON.stringify({ issueNumber: formalIssueNumber, issueMode: "formal" })),
    writeFile(resolve(dir, "work-records.json"), JSON.stringify(works)),
    writeFile(resolve(dir, "asset-manifest.json"), JSON.stringify({ issueNumber: formalIssueNumber, assets }))
  ]);
  return dir;
}

function runDistributionCheck(issueDir: string) {
  return spawnSync(process.execPath, [resolve("scripts", "check-medium-distribution.mjs"), "--issue", issueDir], { cwd: skillRoot, encoding: "utf8" });
}

test("formal selection rejects a single Work field and route even when all files are valid images", async () => {
  const dir = await writeDistributionFixture(
    [work("work-a", "architecture", "route-a"), work("work-b", "architecture", "route-a"), work("work-c", "architecture", "route-a")],
    [asset("asset-a", "work-a", "route-a"), asset("asset-b", "work-b", "route-a"), asset("asset-c", "work-c", "route-a")]
  );
  try {
    const result = runDistributionCheck(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /at least 3 distinct Work fields/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("formal selection passes when linked formal Works span three fields and two routes", async () => {
  const dir = await writeDistributionFixture(
    [work("work-a", "architecture", "route-a"), work("work-b", "animation", "route-b"), work("work-c", "interactive design", "route-a")],
    [asset("asset-a", "work-a", "route-a"), asset("asset-b", "work-b", "route-b"), asset("asset-c", "work-c", "route-a")]
  );
  try {
    const result = runDistributionCheck(dir);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /3 formal Works across 3 fields and 2 routes/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("formal Assets cannot borrow a field from an unselected or non-formal Work", async () => {
  const dir = await writeDistributionFixture(
    [work("work-a", "architecture", "route-a"), { ...work("work-b", "animation", "route-b"), status: "candidate" }, work("work-c", "painting", "route-c")],
    [asset("asset-a", "work-a", "route-a"), asset("asset-b", "work-b", "route-b"), asset("asset-c", "work-c", "route-c")]
  );
  try {
    const result = runDistributionCheck(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /must reference a formal Work/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
