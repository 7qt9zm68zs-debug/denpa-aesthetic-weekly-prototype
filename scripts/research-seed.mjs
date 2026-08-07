import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const ROUTES = ["work-institution", "formal-mechanism", "cross-medium"];
const DOMAIN_ORDERS = [
  ["architecture", "moving-image", "digital-art", "graphic-design"],
  ["games", "sound", "literature", "spatial-design"],
  ["graphic-design", "architecture", "interactive-work", "moving-image"],
  ["moving-image", "installation", "games", "editorial-design"]
];
const SOURCE_CLASSES = ["institutional-archive", "creator-studio", "festival-or-exhibition", "independent-publication", "project-documentation"];
const ENTRY_STRATEGIES = ["named-work", "catalog-browse", "mechanism-phrase", "related-project-hop", "cross-field-analogy"];
const QUERY_STRUCTURES = ["broad-to-narrow", "mechanism-to-work", "work-to-neighbor", "institution-to-project", "medium-to-contrast"];
const HOP_STRATEGIES = ["single-source-depth", "two-hop-related", "source-switch-after-two", "reverse-chronology", "adjacent-medium"];
const defaultHistoryPath = "D:/DenpaVisualIndex/research-route-history.json";

function hashInt(seed, label) {
  return Number.parseInt(createHash("sha256").update(`${seed}:${label}`).digest("hex").slice(0, 12), 16);
}

function pick(seed, label, values) {
  return values[hashInt(seed, label) % values.length];
}

function shuffled(seed, label, values) {
  return [...values].sort((left, right) => hashInt(seed, `${label}:${left}`) - hashInt(seed, `${label}:${right}`));
}

function routeFingerprint(route) {
  return createHash("sha256").update(JSON.stringify({
    routeKind: route.routeKind,
    domainOrder: route.domainOrder,
    sourceClass: route.sourceClass,
    entryStrategy: route.entryStrategy,
    queryStructure: route.queryStructure,
    hopStrategy: route.hopStrategy
  })).digest("hex");
}

export function createRoutePlan(seed, issueNumber, priorFingerprints = []) {
  const recent = new Set(priorFingerprints.slice(-4));
  const routes = ROUTES.map((routeKind, index) => {
    let attempt = 0;
    let route;
    do {
      const prefix = `${routeKind}:${index}:${attempt}`;
      route = {
        routeId: `route-${String.fromCharCode(97 + index)}`,
        routeKind,
        domainOrder: shuffled(seed, `${prefix}:domains`, pick(seed, `${prefix}:domain-order`, DOMAIN_ORDERS)),
        sourceClass: pick(seed, `${prefix}:source`, SOURCE_CLASSES),
        entryStrategy: pick(seed, `${prefix}:entry`, ENTRY_STRATEGIES),
        queryStructure: pick(seed, `${prefix}:query`, QUERY_STRUCTURES),
        hopStrategy: pick(seed, `${prefix}:hop`, HOP_STRATEGIES),
        candidateOrderSalt: createHash("sha256").update(`${seed}:${prefix}:candidate-order`).digest("hex").slice(0, 16),
        maxHops: 3 + (hashInt(seed, `${prefix}:max-hops`) % 3)
      };
      route.fingerprint = routeFingerprint(route);
      attempt += 1;
    } while (recent.has(route.fingerprint) && attempt < 20);
    return { ...route, rerollCount: attempt - 1 };
  });
  return {
    version: 1,
    issueNumber,
    routePlanVersion: "seeded-independent-routes-v1",
    routeCooldownIssues: 4,
    routes
  };
}

export async function ensureResearchSeed(issueDir, issueNumber) {
  const path = resolve(issueDir, "research-seed.json");
  if (existsSync(path)) {
    const value = JSON.parse(await readFile(path, "utf8"));
    if (value.issueNumber !== issueNumber || !value.seed || value.algorithm !== "sha256-seeded-route-plan-v1" || !value.createdAt) throw new Error("research-seed.json does not match the current issue");
    if (!existsSync(resolve(issueDir, "research-route-plan.json"))) await writeRoutePlan(issueDir, value, issueNumber);
    return value;
  }
  const value = {
    version: 2,
    issueNumber,
    seed: randomBytes(32).toString("hex"),
    algorithm: "sha256-seeded-route-plan-v1",
    createdAt: new Date().toISOString()
  };
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
  await writeRoutePlan(issueDir, value, issueNumber);
  return value;
}

export async function writeRoutePlan(issueDir, seedRecord, issueNumber) {
  const historyPath = process.env.DENPA_ROUTE_HISTORY_PATH ? resolve(process.env.DENPA_ROUTE_HISTORY_PATH) : resolve(defaultHistoryPath);
  const history = existsSync(historyPath) ? JSON.parse(await readFile(historyPath, "utf8")) : { fingerprints: [] };
  const plan = createRoutePlan(seedRecord.seed, issueNumber, history.fingerprints ?? []);
  await writeFile(resolve(issueDir, "research-route-plan.json"), `${JSON.stringify(plan, null, 2)}\n`);
  return plan;
}

export async function finalizeRouteExecution(issueDir, execution, options = {}) {
  const plan = JSON.parse(await readFile(resolve(issueDir, "research-route-plan.json"), "utf8"));
  if (!Array.isArray(execution?.routes) || execution.routes.length !== 3) throw new Error("research route execution must contain three routes");
  for (const route of plan.routes) {
    const actual = execution.routes.find((item) => item.routeId === route.routeId);
    if (!actual || actual.fingerprint !== route.fingerprint || !Array.isArray(actual.visitedUrls) || !Array.isArray(actual.queries) || !Array.isArray(actual.candidateOrder)) throw new Error(`route execution is incomplete: ${route.routeId}`);
  }
  await writeFile(resolve(issueDir, "research-route-execution.json"), `${JSON.stringify(execution, null, 2)}\n`);
  const historyPath = options.historyPath ? resolve(options.historyPath) : process.env.DENPA_ROUTE_HISTORY_PATH ? resolve(process.env.DENPA_ROUTE_HISTORY_PATH) : resolve(defaultHistoryPath);
  const old = existsSync(historyPath) ? JSON.parse(await readFile(historyPath, "utf8")) : { fingerprints: [] };
  const fingerprints = [...(old.fingerprints ?? []), ...plan.routes.map((route) => route.fingerprint)].slice(-24);
  await writeFile(historyPath, `${JSON.stringify({ fingerprints, updatedAt: new Date().toISOString() }, null, 2)}\n`);
}

export async function requireBlindResearch(issueDir, issueNumber) {
  const seed = await ensureResearchSeed(issueDir, issueNumber);
  const statePath = resolve(issueDir, "blind-research-state.json");
  const evidencePath = resolve(issueDir, "evidence-records.json");
  const routePath = resolve(issueDir, "research-route-execution.json");
  if (!existsSync(statePath) || !existsSync(evidencePath) || !existsSync(routePath)) throw new Error("blind research requires state, evidence records, and route execution");
  const [state, evidence, execution] = await Promise.all([statePath, evidencePath, routePath].map(async (path) => JSON.parse(await readFile(path, "utf8"))));
  if (state.issueNumber !== issueNumber || state.status !== "complete" || state.derivedAfterResearch !== true) throw new Error("blind research is not complete");
  if (!Array.isArray(state.observations) || state.observations.length < 3 || !Array.isArray(evidence.records) || evidence.records.length < 3) throw new Error("blind research has insufficient evidence-bound observations");
  const evidenceIds = new Set(evidence.records.map((record) => record.evidenceId));
  for (const observation of state.observations) {
    if (!observation.evidenceId || !evidenceIds.has(observation.evidenceId)) throw new Error("blind observation is not bound to a canonical evidence record");
  }
  await finalizeRouteExecution(issueDir, execution);
  return { seed, state, evidence, execution };
}

if (process.argv[1]?.endsWith("research-seed.mjs")) {
  const issueIndex = process.argv.indexOf("--issue");
  const issueDir = issueIndex >= 0 ? process.argv[issueIndex + 1] : process.env.DENPA_ISSUE_PATH;
  if (!issueDir) throw new Error("research-seed requires --issue <path>");
  const issue = JSON.parse(await readFile(resolve(issueDir, "issue.json"), "utf8"));
  const seed = await ensureResearchSeed(issueDir, issue.issueNumber);
  console.log(`Research seed and route plan ready: ${seed.issueNumber}`);
}
