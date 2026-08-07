---
name: denpa-aesthetic-weekly
description: "Research and produce a local Denpa aesthetic weekly issue from real visual works using seeded independent exploration routes, evidence-bound curation, human material and design checkpoints, and responsive local web production."
---

# Denpa Aesthetic Weekly

Use only with an explicit `--issue <path>` or `DENPA_ISSUE_PATH`. Keep all output local. Never use previous issue content as new research material. The history system may compare duplicates and abstract route fingerprints only.

## Core rules

- A Work is a complete project or practice. A formal Asset is an inspectable image, detail, or video frame belonging to one Work. A source-page screenshot is evidence about a source page, never a formal Asset.
- Do not fill a quota. Every stage may end with `insufficient_evidence`, `insufficient_material`, `duplicate`, `low_quality`, or `unverifiable`.
- A formal issue uses 4-6 formal Works and 8-12 formal Assets.
- Formal Assets require one Work ID, one original-image identity, original page, local file, capture method, source hash, source asset ID, route, selection rationale, evidence IDs, and duplicate result.
- Formal material must be readable as the Work itself. Download the original image when possible; otherwise crop a specific visible image element, or capture one timestamped frame from a directly playable official video. Never use a full webpage, browser chrome, an embedded player page, search result, or an unavailable remote hotlink as the formal image.
- Before adding an Asset to `asset-manifest.json`, use an explicit `capture-plan.json` and run `npm run capture:sources -- --issue <path>`. Its result is `capture-artifacts.json`: copy its `captureKind`, `sourceMediaUrl`, and, for video, `frameTimeSeconds` into the Asset record. `page-evidence` captures belong only in `evidence-pages/` and may not enter the manifest.
- If an official video cannot be supplied as a directly playable media URL and there is no official still or press image, retain it as text/source evidence only. Do not substitute a screenshot of the webpage or video-player interface.
- A Work may become formal only after independent review answers yes to: real and inspectable, whole work coheres, has a formal highlight, and highlight is integrated with the whole.
- Do not treat field presence, a score, or `passed: true` as evidence.

## Seeded blind research

1. Run `npm run research:seed -- --issue <path>`. The seed writes `research-route-plan.json`; it controls domain order, source class, entry strategy, query structure, hop strategy, and candidate order.
2. Execute exactly three isolated routes: `work-institution`, `formal-mechanism`, and `cross-medium`. Keep their sources, Works, Assets, and search results separate until proposal formation.
3. Record all executed queries, visited pages, candidate order, acceptance/rejection reasons, and route fingerprint in `research-route-execution.json`. Candidate Works must use fields named in that route's `domainOrder`; do not substitute a convenient off-plan field. Each route must cover at least two planned domains, or record one `no-valid-candidate` stop with a real reason and allowed stop reason for every unfilled planned domain.
4. Capture each evidence item in `evidence-records.json`. It must bind `workId`, `assetId`, source URL, page location, observation, captured source snapshot, and quoted text. The snapshot must contain that text.
5. The producer and verifier must use different run IDs and different contexts. Evidence without independent verification cannot enter a proposal.
6. `blind-research-state.json` may reference only canonical evidence IDs, with at least one observation/evidence record from each of the three routes. Do not write titles, palettes, design references, or themes before the blind observations are complete.

## Theme confirmation

Each proposal must come from one route and contain 4-6 Works, its local visible Assets, a shared observable mechanism, distinct manifestations, a boundary or counterexample, evidence IDs, risks, and continuation routes.

The proposal page must show works, evidence, mechanism, boundary, risk, and continuation route before title and editorial language. A color, era, creator, or subject resemblance alone is not a mechanism.

Run `npm run build:topic-proposals -- --issue <path>`, then stop for the `theme` confirmation.

## Material confirmation

After the selected theme, promote records through `lead -> verified -> candidate -> formal`; never jump states. Capture only the formal Assets that are justified by the selected Work set.

Run the provenance, duplicate, evidence, and research checks. Then run `npm run build:material-review -- --issue <path>` and stop for the `materials` confirmation. Do not describe screened material as human-approved before this receipt exists.

Formal material must span at least three Work fields and at least two independent discovery routes. Field is read from the linked Work record, never inferred from a downloaded image's MIME type. Downstream design steps re-run these gates, so an older confirmation cannot carry invalid material forward.

## Design research and prototype

`design-research-package.json` contains source-site facts, screenshots, page locations, observed mechanisms, labeled transferable inferences, and identity elements that must not be copied. It contains three lightweight structural directions only, not three runnable products.

Run `npm run build:design-review -- --issue <path>` and stop for the `art-direction` confirmation. After selection, create `design-execution-package.json` for that direction only. It must explain selected mechanisms, theme fit, use of formal Assets, desktop/mobile behavior, and differences from the reference.

Build one runnable prototype, run `npm run build:prototype-review -- --issue <path>`, and stop for the `prototype` confirmation. Only then expand the final page and run desktop/mobile QA.

## Completion

Run `npm run complete:formal -- --issue <path>` only after all four receipts exist. It validates route execution, evidence, Work/Asset provenance, duplicate checks, quality questions, design research/execution separation, responsive QA, and local release data.
