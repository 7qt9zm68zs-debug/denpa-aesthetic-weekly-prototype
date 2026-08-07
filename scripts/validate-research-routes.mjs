import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/research-route-plan.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";

const STOP_REASONS = new Set(["insufficient_evidence", "insufficient_material", "duplicate", "low_quality", "unverifiable"]);

function ids(value) {
  return Array.isArray(value) ? value : [];
}

function stopRecords(route) {
  return ids(route.domainStops ?? route.domainOutcomes)
    .filter((record) => record?.outcome === "no-valid-candidate" || record?.status === "no-valid-candidate");
}

function assertStopsForUnfilledDomains(route, actual, coveredDomains) {
  if (coveredDomains.size >= 2) return;
  const expected = route.domainOrder.filter((domain) => !coveredDomains.has(domain));
  const stops = stopRecords(actual);
  const byDomain = new Map(stops.map((record) => [record.domain, record]));
  for (const domain of expected) {
    const record = byDomain.get(domain);
    if (!record || !STOP_REASONS.has(record.stopReason) || typeof record.reason !== "string" || record.reason.trim().length < 8) {
      throw new Error(`route ${route.routeId} covered only ${coveredDomains.size} planned domain(s); missing no-valid-candidate stop for ${domain}`);
    }
  }
  for (const record of stops) {
    if (!route.domainOrder.includes(record.domain)) throw new Error(`route ${route.routeId} records a stop for unplanned domain ${record.domain}`);
  }
}

function assertRouteCandidates(route, actual, worksById) {
  const candidateIds = ids(actual.candidateOrder);
  if (!candidateIds.length) throw new Error(`route lacks real execution trace: ${route.routeId}`);
  if (new Set(candidateIds).size !== candidateIds.length) throw new Error(`route candidate order repeats a Work: ${route.routeId}`);

  const routeWorkIds = new Set([...worksById.values()].filter((work) => work.discoveryRoute === route.routeId).map((work) => work.id));
  const coveredDomains = new Set();
  for (const workId of candidateIds) {
    const work = worksById.get(workId);
    if (!work) throw new Error(`route ${route.routeId} candidateOrder references missing Work ${workId}`);
    if (work.discoveryRoute !== route.routeId) throw new Error(`route ${route.routeId} candidateOrder uses Work from ${work.discoveryRoute ?? "no route"}: ${workId}`);
    if (!route.domainOrder.includes(work.field)) throw new Error(`route ${route.routeId} uses off-plan candidate field ${work.field}: ${workId}`);
    coveredDomains.add(work.field);
    routeWorkIds.delete(workId);
  }
  if (routeWorkIds.size) throw new Error(`route ${route.routeId} has Work records absent from candidateOrder: ${[...routeWorkIds].join(", ")}`);

  for (const accepted of ids(actual.accepted)) {
    const workId = typeof accepted === "string" ? accepted : accepted?.workId;
    if (!candidateIds.includes(workId)) throw new Error(`route ${route.routeId} accepts a Work absent from candidateOrder: ${workId ?? "unknown"}`);
  }
  assertStopsForUnfilledDomains(route, actual, coveredDomains);
}

function assertBlindObservations(state, evidence, worksById, plan) {
  const evidenceById = new Map(ids(evidence.records).map((record) => [record.evidenceId, record]));
  const seenRoutes = new Set();
  for (const observation of ids(state.observations)) {
    const record = evidenceById.get(observation?.evidenceId);
    if (!record) throw new Error(`blind observation is not bound to a canonical evidence record: ${observation?.evidenceId ?? "unknown"}`);
    const work = worksById.get(record.workId);
    if (!work) throw new Error(`blind observation evidence references missing Work ${record.workId}`);
    if (!plan.routes.some((route) => route.routeId === work.discoveryRoute)) throw new Error(`blind observation Work has no planned route: ${work.id}`);
    seenRoutes.add(work.discoveryRoute);
  }
  for (const route of plan.routes) {
    if (!seenRoutes.has(route.routeId)) throw new Error(`blind research lacks an observation/evidence record from ${route.routeId}`);
  }
}

try {
  const issueDir = issueArg();
  const [issue, plan, execution, works, state, evidence] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "research-route-plan.json")),
    json(resolve(issueDir, "research-route-execution.json")),
    json(resolve(issueDir, "work-records.json")),
    json(resolve(issueDir, "blind-research-state.json")),
    json(resolve(issueDir, "evidence-records.json"))
  ]);
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(plan)) throw new Error(`research route plan is invalid: ${validate.errors?.map((error) => error.message).join(", ")}`);
  if (plan.issueNumber !== issue.issueNumber || execution.issueNumber !== issue.issueNumber || state.issueNumber !== issue.issueNumber || evidence.issueNumber !== issue.issueNumber) throw new Error("research records belong to a different issue");
  const routeKinds = new Set(plan.routes.map((route) => route.routeKind));
  if (routeKinds.size !== 3) throw new Error("the three routes must have distinct route kinds");
  if (!Array.isArray(works)) throw new Error("work-records.json must contain canonical Work records");
  const worksById = new Map(works.map((work) => [work.id, work]));
  if (worksById.size !== works.length) throw new Error("work-records.json has duplicate Work IDs");

  for (const route of plan.routes) {
    const actual = execution.routes?.find((item) => item.routeId === route.routeId);
    if (!actual) throw new Error(`route execution missing: ${route.routeId}`);
    if (actual.fingerprint !== route.fingerprint) throw new Error(`route execution does not match seed plan: ${route.routeId}`);
    if (!Array.isArray(actual.queries) || !actual.queries.length || !Array.isArray(actual.visitedUrls) || !actual.visitedUrls.length) throw new Error(`route lacks real execution trace: ${route.routeId}`);
    assertRouteCandidates(route, actual, worksById);
  }
  assertBlindObservations(state, evidence, worksById, plan);
  console.log("Research routes valid: plan-conformant candidates and evidence from all three routes");
} catch (error) {
  fail(error);
}
