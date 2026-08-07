import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createRoutePlan } from "../scripts/research-seed.mjs";

test("a seed deterministically produces three independent route cards", () => {
  const first = createRoutePlan("a".repeat(64), "000");
  const second = createRoutePlan("a".repeat(64), "000");
  assert.deepEqual(first, second);
  assert.deepEqual(first.routes.map((route) => route.routeKind).sort(), ["cross-medium", "formal-mechanism", "work-institution"]);
  assert.equal(new Set(first.routes.map((route) => route.fingerprint)).size, 3);
});

test("evidence validator rejects a quote not present in the captured source and an unisolated verifier", async () => {
  const dir = await mkdtemp(resolve(tmpdir(), "denpa-evidence-"));
  try {
    await mkdir(resolve(dir, "captures"), { recursive: true });
    await writeFile(resolve(dir, "captures", "source.html"), "The source contains a real observation.");
    await writeFile(resolve(dir, "issue.json"), JSON.stringify({ issueNumber: "000" }));
    await writeFile(resolve(dir, "work-records.json"), JSON.stringify([{ id: "work-a" }]));
    await writeFile(resolve(dir, "asset-manifest.json"), JSON.stringify({ assets: [{ id: "asset-a", workId: "work-a" }] }));
    const record = { evidenceId: "evidence-a", workId: "work-a", assetId: "asset-a", sourceUrl: "https://example.test/source", pageLocation: "body", observation: "A real observation is visible in the source.", sourceSnapshotPath: "captures/source.html", quotedText: "real observation", producerRunId: "producer-1", producerContext: "context-a", verification: { status: "pass", verifierRunId: "verifier-1", verifierContext: "context-b" } };
    await writeFile(resolve(dir, "evidence-records.json"), JSON.stringify({ issueNumber: "000", records: [record] }));
    const valid = spawnSync(process.execPath, [resolve("scripts", "validate-evidence.mjs"), "--issue", dir], { cwd: resolve("."), encoding: "utf8" });
    assert.equal(valid.status, 0, valid.stderr);
    record.verification.verifierContext = "context-a";
    await writeFile(resolve(dir, "evidence-records.json"), JSON.stringify({ issueNumber: "000", records: [record] }));
    const invalid = spawnSync(process.execPath, [resolve("scripts", "validate-evidence.mjs"), "--issue", dir], { cwd: resolve("."), encoding: "utf8" });
    assert.notEqual(invalid.status, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
