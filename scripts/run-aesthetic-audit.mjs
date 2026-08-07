import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import reviewSchema from "../schemas/aesthetic-review.schema.json" with { type: "json" };
import auditSchema from "../schemas/aesthetic-audit.schema.json" with { type: "json" };
import revisionSchema from "../schemas/design-revision-plan.schema.json" with { type: "json" };
import { fail, issueArg, json, skillRoot } from "./common.mjs";
import { isFormalIssue } from "./phase-gate.mjs";
import { isSystemTest } from "./issue-mode.mjs";

function outputArg() {
  const index = process.argv.indexOf("--output");
  return index >= 0 && process.argv[index + 1] ? resolve(process.argv[index + 1]) : undefined;
}

function issueEvidencePath(issueDir, path) {
  return isAbsolute(path) ? resolve(path) : resolve(issueDir, path);
}

function qaEvidencePath(issueDir, path) {
  const root = resolve(issueDir, "qa");
  const full = issueEvidencePath(issueDir, path);
  if (full !== root && !full.startsWith(`${root}${sep}`)) throw new Error(`截图证据不在当前期的 qa 目录中：${path}`);
  return full;
}

function codeEvidencePath(issueDir, path) {
  if (isAbsolute(path)) return resolve(path);
  const issuePath = resolve(issueDir, path);
  if (existsSync(issuePath)) return issuePath;
  return resolve(skillRoot, path);
}

const digestFile = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");

try {
  const issueDir = issueArg();
  const outputDir = outputArg() ?? issueDir;
  const issue = await json(resolve(issueDir, "issue.json"));
  if (!isFormalIssue(issue) && !isSystemTest(issue)) {
    console.log("非正式期刊跳过页面审美审计");
    process.exit(0);
  }

  const reviewPath = existsSync(resolve(issueDir, "page-aesthetic-evaluation.json"))
    ? resolve(issueDir, "page-aesthetic-evaluation.json")
    : resolve(issueDir, "aesthetic-review.json");
  const revisionPath = resolve(issueDir, "design-revision-plan.json");
  if (!existsSync(revisionPath)) throw new Error("正式页面缺少 design-revision-plan.json");

  const [review, revision, metrics, runState, designResearch, designExecution] = await Promise.all([
    json(reviewPath),
    json(revisionPath),
    json(resolve(issueDir, "qa-metrics.json")),
    json(resolve(issueDir, "qa-run-state.json")),
    json(resolve(issueDir, "design-research-package.json")),
    json(resolve(issueDir, "design-execution-package.json"))
  ]);

  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateReview = ajv.compile(reviewSchema);
  if (!validateReview(review)) throw new Error(`页面审美评价无效：${ajv.errorsText(validateReview.errors)}`);
  const validateRevision = ajv.compile(revisionSchema);
  if (!validateRevision(revision)) throw new Error(`design-revision-plan 无效：${ajv.errorsText(validateRevision.errors)}`);
  if (review.issueNumber !== issue.issueNumber || revision.issueNumber !== issue.issueNumber) throw new Error("审美评价或修改计划的期号与 issue.json 不一致");

  const roundNumbers = review.rounds.map((round) => round.round);
  if (new Set(roundNumbers).size !== roundNumbers.length || Math.min(...roundNumbers) !== 1 || Math.max(...roundNumbers) < 2) throw new Error("必须记录至少两轮连续页面审美评价");
  const firstRound = review.rounds.find((round) => round.round === 1);
  const secondRound = review.rounds.find((round) => round.round === 2);
  if (!firstRound || !secondRound) throw new Error("页面审美评价必须包含第一轮和第二轮");
  if (!secondRound.changes.length) throw new Error("第二轮必须记录针对第一轮问题实施的真实修改");
  const implemented = new Set(secondRound.implementedProblemIds);
  const missingProblems = revision.problems.map((problem) => problem.problemId).filter((id) => !implemented.has(id));
  if (missingProblems.length) throw new Error(`第二轮未绑定修改计划中的问题：${missingProblems.join(", ")}`);

  const latestTwoRuns = runState.runs.slice(-2);
  if (latestTwoRuns.length < 2 || latestTwoRuns[0].bundleDigest === latestTwoRuns[1].bundleDigest) throw new Error("第二轮 QA 必须基于第一轮之后真实变更的页面包");
  for (const round of review.rounds) {
    const recorded = runState.runs.find((run) => run.runNumber === round.round);
    if (!recorded) throw new Error(`QA 状态中缺少第 ${round.round} 轮`);
    for (const [path, recordedPath, recordedDigest] of [
      [round.desktopScreenshot, recorded.desktopScreenshot, recorded.desktopScreenshotDigest],
      [round.mobileScreenshot, recorded.mobileScreenshot, recorded.mobileScreenshotDigest]
    ]) {
      const screenshot = qaEvidencePath(issueDir, path);
      if (!existsSync(screenshot)) throw new Error(`页面审美评价引用的截图不存在：${path}`);
      if (resolve(recordedPath) !== screenshot) throw new Error(`页面审美评价引用了错误的 QA 截图：${path}`);
      if (await digestFile(screenshot) !== recordedDigest) throw new Error(`页面审美评价截图摘要不一致：${path}`);
    }
  }

  for (const [check, evidence] of Object.entries(review.visualEvidence)) {
    for (const path of evidence.screenshotPaths) {
      const screenshot = qaEvidencePath(issueDir, path);
      if (!existsSync(screenshot)) throw new Error(`${check} 的截图证据不存在：${path}`);
    }
    for (const path of evidence.codeFiles) {
      const code = codeEvidencePath(issueDir, path);
      if (!existsSync(code)) throw new Error(`${check} 的文件证据不存在：${path}`);
    }
  }
  for (const deviation of review.intentionalDeviations) {
    if (!existsSync(issueEvidencePath(issueDir, deviation.evidencePath))) throw new Error(`规则偏离证据不存在：${deviation.evidencePath}`);
  }

  const designPackage = {
    packages: designResearch.packages.map((item) => ({
      ...item,
      mechanisms: item.mechanisms.map((mechanism) => ({ ...mechanism, id: mechanism.name, prototypeCodeFiles: [designExecution.prototype.entryPath] })),
      coreInteractionMechanismIds: item.mechanisms.filter((mechanism) => mechanism.decision === "adopt").map((mechanism) => mechanism.name),
      prototype: { structureSignature: item.structureProposal.signature }
    }))
  };
  const selectedResearch = designPackage.packages.find((item) => item.id === designExecution.designPackageId);
  if (!selectedResearch) throw new Error("design execution package points to an unknown research direction");
  const adoptedNames = new Set(selectedResearch.mechanisms.filter((mechanism) => mechanism.decision === "adopt").map((mechanism) => mechanism.name));
  if (designExecution.selectedMechanisms.some((name) => !adoptedNames.has(name))) throw new Error("design execution package selects a rejected or unknown mechanism");
  const artDirection = { designPackageId: designExecution.designPackageId, referenceMechanismIds: [...adoptedNames] };
  const selectedPackage = designPackage.packages.find((item) => item.id === artDirection.designPackageId);
  if (!selectedPackage) throw new Error("art-direction.json 指向不存在的设计包");
  const adoptedMechanisms = selectedPackage.mechanisms.filter((mechanism) => mechanism.decision === "adopt");
  const coreIds = new Set(selectedPackage.coreInteractionMechanismIds);
  if (artDirection.referenceMechanismIds.some((id) => !coreIds.has(id)) || coreIds.size !== artDirection.referenceMechanismIds.length) throw new Error("正式页面核心交互与已确认设计包不一致");
  for (const mechanism of adoptedMechanisms) {
    if (!mechanism.pageLocation || !mechanism.evidenceScreenshot || !mechanism.prototypeCodeFiles.length) throw new Error(`${mechanism.id}: 参考机制缺少页面位置、截图或代码文件证据`);
  }
  if (new Set(designPackage.packages.map((item) => item.prototype.structureSignature.trim().toLowerCase())).size !== 3) throw new Error("三个设计原型的结构没有明显区分");

  const colorScore = Object.values(review.scores.color).reduce((sum, value) => sum + value, 0);
  const scoreMap = {
    materialTheme: review.scores.materialTheme,
    composition: review.scores.composition,
    color: colorScore,
    hierarchyTypography: review.scores.hierarchyTypography,
    densityRhythm: review.scores.densityRhythm,
    materialRelations: review.scores.materialRelations,
    referenceDerivation: review.scores.referenceDerivation
  };
  const minimums = { materialTheme: 9, composition: 9, color: 12, hierarchyTypography: 9, densityRhythm: 9, materialRelations: 6, referenceDerivation: 6 };
  const total = Object.values(scoreMap).reduce((sum, value) => sum + value, 0);
  const hardReviewPass = Object.values(review.hardChecks).every(Boolean) && Object.values(review.visualEvidence).every((item) => item.passed);
  const hardMetricsPass = metrics.views?.every((view) => !view.overflow && !view.brokenImages?.length && !view.unexpectedImages?.length && !view.missingAssetIds?.length && !view.missingSegmentIds?.length && !view.unexpectedSegmentIds?.length && !view.misplacedAssets?.length && !view.sparseSections?.length && !view.lowCoverage && !view.excessiveBlank);
  const scorePass = total >= 84 && Object.entries(minimums).every(([key, minimum]) => scoreMap[key] >= minimum);
  const status = hardReviewPass && hardMetricsPass && scorePass ? "pass" : "fail";
  const audit = { issueNumber: issue.issueNumber, generatedAt: new Date().toISOString(), automated: metrics, scores: { ...scoreMap, colorDetails: review.scores.color }, total, status, rounds: review.rounds.length, intentionalDeviations: review.intentionalDeviations };
  const validateAudit = ajv.compile(auditSchema);
  if (!validateAudit(audit)) throw new Error(`aesthetic-audit 输出无效：${ajv.errorsText(validateAudit.errors)}`);

  await writeFile(resolve(issueDir, "aesthetic-audit.json"), `${JSON.stringify(audit, null, 2)}\n`);
  await writeFile(resolve(outputDir, "aesthetic-audit.json"), `${JSON.stringify(audit, null, 2)}\n`);
  const rows = Object.entries(scoreMap).map(([key, value]) => `<tr><th>${key}</th><td>${value}</td></tr>`).join("");
  const colorRows = Object.entries(review.scores.color).map(([key, value]) => `<tr><th>${key}</th><td>${value}/4</td></tr>`).join("");
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>第 ${issue.issueNumber} 期页面审美评价</title><style>body{font-family:system-ui,sans-serif;margin:40px;max-width:960px;color:#171917}h1{font-size:48px}table{border-collapse:collapse;width:100%;margin:24px 0}th,td{border:1px solid #777;padding:10px;text-align:left}.pass{color:#176b38}.fail{color:#a32121}</style></head><body><h1>第 ${issue.issueNumber} 期页面审美评价</h1><p class="${status}">${status === "pass" ? "通过" : "未通过"} · ${total}/100 · ${review.rounds.length} 轮</p><h2>总评分</h2><table>${rows}</table><h2>色彩评分</h2><table>${colorRows}</table><h2>自动色彩指标</h2><pre>${JSON.stringify(metrics.views?.map((view) => ({ view: view.name, color: view.color })), null, 2)}</pre></body></html>`;
  await writeFile(resolve(issueDir, "aesthetic-audit.html"), html);
  await writeFile(resolve(outputDir, "aesthetic-audit.html"), html);
  await writeFile(resolve(issueDir, "page-aesthetic-evaluation.json"), `${JSON.stringify(review, null, 2)}\n`);
  await writeFile(resolve(outputDir, "page-aesthetic-evaluation.json"), `${JSON.stringify(review, null, 2)}\n`);
  await writeFile(resolve(outputDir, "design-revision-plan.json"), `${JSON.stringify(revision, null, 2)}\n`);
  if (status !== "pass") throw new Error(`页面审美评价未通过：${total}/100`);
  console.log(`页面审美评价通过：${total}/100`);
} catch (error) {
  fail(error);
}
