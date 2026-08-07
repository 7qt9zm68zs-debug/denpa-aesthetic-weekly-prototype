import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { isFormalIssue } from "./issue-mode.mjs";

const readOptional = async (path, fallback) => existsSync(path) ? JSON.parse(await readFile(path, "utf8")) : fallback;
const hamming = (a, b) => { let v = BigInt(`0x${a}`) ^ BigInt(`0x${b}`); let n = 0; while (v) { n += Number(v & 1n); v >>= 1n; } return n; };

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const manifest = await json(resolve(issueDir, "asset-manifest.json"));
  const plan = await json(resolve(issueDir, "layout-plan.json"));
  const candidates = await readOptional(resolve(issueDir, "work-records.json"), await readOptional(resolve(issueDir, "research-candidates.json"), []));
  const copy = await readOptional(resolve(issueDir, "visible-copy.json"), { nodes: [] });
  const formal = isFormalIssue(issue);
  const failures = [];
  if (formal) {
    for (const name of ["research-seed.json", "blind-research-state.json"]) if (!existsSync(resolve(issueDir, name))) failures.push(`缺少 ${name}`);
  }

  const byUrl = new Map(); const bySourceHash = new Map();
  for (const asset of manifest.assets) {
    for (const [label, value, map] of [["originalUrl", asset.originalUrl, byUrl], ["sourceImageSha256", asset.sourceImageSha256, bySourceHash]]) {
      if (!value) continue;
      if (map.has(value) && map.get(value) !== asset.id) failures.push(`正式素材复用同一 ${label}: ${map.get(value)} / ${asset.id}`);
      map.set(value, asset.id);
    }
  }
  for (let i = 0; i < manifest.assets.length; i++) for (let j = i + 1; j < manifest.assets.length; j++) {
    const a = manifest.assets[i], b = manifest.assets[j];
    if (a.id !== b.id && a.workId !== b.workId && a.perceptualHash && b.perceptualHash && hamming(a.perceptualHash, b.perceptualHash) <= 4) failures.push(`跨 Work 近重复素材: ${a.id} / ${b.id}`);
  }
  const assetDistinctness = { issueNumber: issue.issueNumber, generatedAt: new Date().toISOString(), assetCount: manifest.assets.length, distinctOriginalUrls: byUrl.size, failures: failures.filter((item) => item.includes("素材")) };
  await writeFile(resolve(issueDir, "asset-distinctness-audit.json"), `${JSON.stringify(assetDistinctness, null, 2)}\n`);

  const segments = plan.segments ?? [];
  const signatures = segments.flatMap((segment) => (segment.workIds ?? []).map((workId) => ({ workId, signature: segment.layoutSignature || segment.desktopLayout || "missing" })));
  const counts = new Map(); for (const row of signatures) counts.set(row.signature, (counts.get(row.signature) ?? 0) + 1);
  const families = new Set(signatures.map((row) => row.signature));
  if (formal && (families.size < 4 || [...counts.values()].some((count) => count / Math.max(1, signatures.length) > 0.25))) failures.push(`Work 版式多样性不足：${families.size} 个布局家族`);
  const layoutAudit = { issueNumber: issue.issueNumber, generatedAt: new Date().toISOString(), workCount: signatures.length, familyCount: families.size, signatureCounts: Object.fromEntries(counts), failures: failures.filter((item) => item.includes("版式")) };
  await writeFile(resolve(issueDir, "layout-diversity-audit.json"), `${JSON.stringify(layoutAudit, null, 2)}\n`);

  const selected = candidates.filter((work) => work.status === "formal");
  const selectedIds = new Set(selected.map((work) => work.id));
  const nodes = copy.nodes ?? [];
  const density = selected.map((work) => {
    const related = nodes.filter((node) => node.workId === work.id || node.sourceId === work.id || node.workIds?.includes?.(work.id));
    const excerpt = related.filter((node) => node.kind === "excerpt").length;
    const translation = related.filter((node) => node.kind === "translation").length;
    const facts = related.filter((node) => node.kind === "fact" || node.kind === "metadata").length;
    return { workId: work.id, excerpt, translation, facts, textLength: related.reduce((sum, node) => sum + String(node.text ?? "").length, 0) };
  });
  if (formal) for (const row of density) if (row.excerpt < 1 || row.translation < 1 || row.facts < 2 || row.textLength < 80) failures.push(`Work 正文密度不足: ${row.workId}`);
  const editorialAudit = { issueNumber: issue.issueNumber, generatedAt: new Date().toISOString(), selectedWorkCount: selectedIds.size, perWork: density, failures: failures.filter((item) => item.includes("正文")) };
  await writeFile(resolve(issueDir, "editorial-density-audit.json"), `${JSON.stringify(editorialAudit, null, 2)}\n`);

  if (failures.length) throw new Error(failures.join("; "));
  console.log(`Editorial quality valid: ${issue.issueNumber}`);
} catch (error) { fail(error); }
