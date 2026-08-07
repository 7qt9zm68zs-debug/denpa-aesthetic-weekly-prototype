import test from "node:test";
import assert from "node:assert/strict";
import { checkAssetBinding, checkAssetOverlap, checkFormalImageStyle, checkProposalDiversity, checkPerceptualDistance, checkWorkOverlap } from "../src/lib/topicIntegrity";
import { assertSourceDiversity, sourceDiversity } from "../scripts/source-diversity.mjs";

const work = { id: "work-a", creator: "Creator A", title: "Work A", year: 2024 };
const asset = { id: "asset-a", workId: "work-a", localPath: "assets/a.jpg", sha256: "a", perceptualHash: "0", creator: "Creator A", workTitle: "Work A", year: 2024 };

test("image metadata cannot drift from canonical Work", () => assert.throws(() => checkAssetBinding({ ...asset, workTitle: "Work B" }, work), /metadata diverges/));
test("same local file cannot bind to different Works", () => assert.throws(() => checkAssetBinding({ ...asset, id: "asset-b", workId: "work-b" }, { ...work, id: "work-b" }, [asset]), /localPath/));
test("same SHA-256 cannot bind to different Works", () => assert.throws(() => checkAssetBinding({ ...asset, id: "asset-b", workId: "work-b" }, { ...work, id: "work-b" }, [{ ...asset, localPath: "assets/b.jpg" }]), /SHA-256/));
test("formal image CSS rejects filters and blend modes", () => assert.throws(() => checkFormalImageStyle(".case-full>img{filter:blur(2px);mix-blend-mode:luminosity;opacity:.7}"), /filter/));
test("proposal requires six Works and four creators", () => assert.throws(() => checkProposalDiversity({ id: "t01", previewAssetIds: ["asset-a"] }, new Map([[asset.id, asset]]), new Map([[work.id, work]])), /uniqueWorkCount/));
test("proposal rejects more than two previews from one Work", () => { const assets = new Map<string, any>(); const works = new Map<string, any>(); for (let i = 0; i < 6; i++) { const id = `work-${i}`; works.set(id, { id, creator: `Creator ${i}`, title: `Work ${i}`, year: 2024 }); assets.set(`a${i}`, { ...asset, id: `a${i}`, workId: id, creator: `Creator ${i}`, workTitle: `Work ${i}` }); } assets.set("a6", { ...asset, id: "a6", workId: "work-0", creator: "Creator 0", workTitle: "Work 0" }); assets.set("a7", { ...asset, id: "a7", workId: "work-0", creator: "Creator 0", workTitle: "Work 0" }); assert.throws(() => checkProposalDiversity({ id: "t01", previewAssetIds: ["a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7"] }, assets, works), /exceeds 2/); });
test("placeholder-like formal assets are not accepted by canonical binding", () => assert.throws(() => checkAssetBinding({ ...asset, localPath: "assets/sample.png" }, work, []), /placeholder/));
test("any Work reuse across topic directions is rejected", () => assert.throws(() => checkWorkOverlap(new Set(["a", "b", "c"]), new Set(["a", "d", "e"])), /reuse/));
test("any Asset reuse across topic directions is rejected", () => assert.throws(() => checkAssetOverlap(new Set(["a1", "a2"]), new Set(["a2", "a3"])), /reuse/));
test("recolored or near-identical images across Works are rejected", () => assert.throws(() => checkPerceptualDistance(asset, { ...asset, id: "asset-b", workId: "work-b" }), /perceptual/));
test("source diversity allows one site with multiple pages but rejects one-page monoculture", () => { const assets = [{ sourcePage: "https://a.example/work/1" }, { sourcePage: "https://a.example/work/2" }, { sourcePage: "https://b.example/work/1" }, { sourcePage: "https://c.example/work/1" }, { sourcePage: "https://d.example/work/1" }, { sourcePage: "https://e.example/work/1" }, { sourcePage: "https://f.example/work/1" }, { sourcePage: "https://g.example/work/1" }]; assert.equal(sourceDiversity(assets).distinctDomains, 7); assert.throws(() => assertSourceDiversity(Array.from({ length: 8 }, () => ({ sourcePage: "https://same.example/project" }))), /source diversity|source page/); });
