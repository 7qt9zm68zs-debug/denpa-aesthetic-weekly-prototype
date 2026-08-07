import test from "node:test";
import assert from "node:assert/strict";
import Ajv2020 from "ajv/dist/2020.js";
import workSchema from "../schemas/work-record.schema.json" with { type: "json" };
import topicSchema from "../schemas/topic-proposals.schema.json" with { type: "json" };
import layoutSchema from "../schemas/layout-plan.schema.json" with { type: "json" };
import copySchema from "../schemas/visible-copy.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true, strict: false });

test("Work schema represents a contemporary project and visible mechanism", () => {
  const validate = ajv.compile(workSchema);
  assert.equal(validate({
    id: "w01", title: "Current Practice", creator: "Active Studio", year: 2024, timeBand: "recent", field: "visual practice", region: "context-a", originalSource: "https://studio.example/work", opened: true, visualSeen: true,
    discoveryRoute: "route-a", evidenceIds: ["e01"], visibleThemeMechanism: "A repeated aperture changes the visible field", editorialContribution: "Provides the issue's entry mechanism", status: "candidate"
  }), true);
});

test("proposal schema uses Works and preview Assets instead of a flat image pool", () => {
  const validate = ajv.compile(topicSchema);
  const proposal = { id: "t01", routeId: "route-a", candidateWorkIds: ["w01", "w02", "w03", "w04"], previewAssetIds: ["a01", "a02", "a03", "a04"], commonMechanism: "A visible opening changes attention and spatial pacing.", differentManifestations: ["One work uses scale.", "One work uses crop.", "One work uses sequence."], boundary: "A shared color alone is not sufficient evidence of this mechanism.", evidenceIds: ["e01", "e02", "e03"], risks: ["Evidence may be incomplete."], continuationRoutes: ["Inspect adjacent projects."], publicTitle: "Visible Mechanism", editorialDescription: "A proposal framed only after the observable relations are available." };
  assert.equal(validate({ issueNumber: "000", status: "awaiting-theme-confirmation", proposals: [proposal, { ...proposal, id: "t02", routeId: "route-b" }, { ...proposal, id: "t03", routeId: "route-c" }] }), true);
});

test("layout schema allows a compact 5-segment issue", () => {
  const validate = ajv.compile(layoutSchema);
  const duties = ["COVER", "OPENING", "VISUAL SEQUENCE", "CLOSING", "COLOPHON"] as const;
  const segments = duties.map((duty, index) => ({ id: `S0${index + 1}`, duty, purpose: "A specific reading duty", assetIds: index < 3 ? [`A0${index + 1}`] : [], workIds: index < 3 ? [`W0${index + 1}`] : [], relationIds: [], desktopLayout: "full-width image", mobileLayout: "reordered single column", scale: "large", crop: "preserve ratio", sourceIds: [], whitespacePurpose: "short transition" }));
  assert.equal(validate({ issueNumber: "000", readingOrder: segments.map((segment) => segment.id), segments }), true);
});

test("reader copy accepts user-authored text with unchanged tracking", () => {
  const validate = ajv.compile(copySchema);
  assert.equal(validate({ issueNumber: "000", nodes: [{ copyId: "copy-01", kind: "title", text: "A title supplied by the user", sourceType: "user-authored", unchanged: true, authoredAt: "2026-08-05T00:00:00Z" }] }), true);
});
