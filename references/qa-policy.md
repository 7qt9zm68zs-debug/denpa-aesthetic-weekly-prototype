# QA Policy

Run two changed QA rounds at desktop and mobile sizes. Capture complete-page screenshots only after scrolling, image decoding, font settlement, and observable interaction checks. The second round must use a changed page hash, new screenshots, recorded first-round observations, and actual code or content changes responding to them.

Technical checks cover Work/Asset counts, local image decoding, source bindings, DOM coverage, relation IDs, text provenance, segment IDs, overflow, image area, blank height, contrast, keyboard focus, touch behavior, reduced motion, loading, performance risks, accessibility, and text overflow.

Formal QA also hard-fails when `layout-diversity-audit.json` finds fewer than four layout families or a repeated signature above 25%; `asset-distinctness-audit.json` finds duplicate source identity, crop-only variants, or insufficient multi-image Work coverage; or `editorial-density-audit.json` finds generic/short body copy, missing excerpt/translation bindings, all-large imagery, or a gallery-like image-to-text ratio.

Visual checks must answer with screenshot and file evidence:

- Has the page degraded into a generic SaaS surface?
- Are ordinary repeated cards doing most of the composition?
- Are gradients, blobs, glass, or decoration present without theme evidence?
- Does the first viewport express the issue theme?
- Does the title participate in theme expression rather than sit as metadata?
- Does every adopted reference mechanism cite an original screenshot, page location, and prototype or production code file?
- Is the result only a reference-site copy with changed images and text?
- Are the three prototypes structurally different?
- Is mobile recomposed rather than scaled down?
- Did round two implement real changes from round one?

First-round technical success remains `pending`. Only final aesthetic, source, completeness, originality, both changed QA rounds, and reduced-motion checks can set `qaStatus` to `pass`.
