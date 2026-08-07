# Frontend Build Policy

## Purpose

Turn a confirmed Denpa theme and its formal Assets into three evidence-led original design packages, then build one complete local publication. External reference repositories are never runtime dependencies.

## Frontend question

Before reference research, write one frontend question that names:

- the visible theme mechanism the page must make perceptible;
- the intended viewing order and strongest first-viewport moment;
- the roles of title, type, two colors, image scale, space, and motion;
- the desktop and mobile reading conditions;
- the interaction that may require an internal mechanism test.

## Reference research

1. Find three One Page Love cases with clearly different page structures.
2. Open the original site for each case; an aggregator screenshot alone is insufficient.
3. Save complete desktop and mobile screenshots, record the URL, access time, access status, and visible page position.
4. Inspect the observable DOM hierarchy, computed styles, loaded JavaScript libraries, and visible hover, click, scroll, pointer, timer, or loading states when relevant.
5. Record observations and technical inferences separately. An observation describes visible or measured evidence. An inference names a possible implementation and its confidence; it is never presented as fact.
6. For responsive behavior, compare at least desktop and phone states. Record reorder, regroup, hide/show, crop, type, spacing, navigation, and interaction changes.
7. For motion, record trigger, target, start state, active state, end state, duration or scroll range when measurable, and reduced-motion risk.

## Mechanism extraction

Each candidate contributes 2-4 transferable mechanisms. A mechanism record includes its page location, screenshot evidence, observation, technical inference, reason to adopt or reject, prototype code files, and any internal mechanism-test evidence.

Transfer hierarchy, pacing, scale change, spatial organization, image treatment, title behavior, navigation behavior, or interaction principles. Do not transfer brand names, logos, media, copy, exact CSS, unique illustrations, signature compositions, proprietary effects, or a recognizable identity.

## Original prototypes

Use the same 3-5 formal Assets in all three prototypes so structural comparison is fair. The final publication must not repeat one component structure for every Work: choose the composition per Work and record the choice in `layout-plan.json`. Each prototype must have:

- an actual runnable local entry;
- a desktop screenshot and a recomposed phone screenshot;
- a distinct structure signature;
- a theme-expressive first viewport and title treatment;
- one type system and exactly two base colors;
- explicit spacing, image-scale, rhythm, and motion rules;
- adopted and rejected mechanisms;
- originality changes that separate it from the reference;
- performance, accessibility, and mobile risks;
- a reduced-motion behavior and a complete static first frame.

When a core interaction is complex, build the smallest internal mechanism test before the full prototype. The test proves trigger, state change, cleanup, touch or keyboard path when relevant, and reduced-motion fallback. It creates no user confirmation.

## Design proposal page

`design-proposals.html` is fully Chinese. For every package it shows the One Page Love case, original-site URL and access status, complete original-site screenshots, mechanism breakdown, adopted and rejected mechanisms, original desktop and mobile prototype captures, runnable prototype entry, type, two colors, space, title and motion explanation, originality changes, and performance/mobile risks.

The user selects one package ID. That single selection confirms all design decisions inside the package.

## Full construction

After confirmation, expand the selected package across all formal Assets. Do not turn the page into one repeated card family. Match segment composition to Work and Asset roles. Preserve the confirmed mechanism while changing identity, proportions, copy, imagery, and detailed composition.

Use semantic HTML, responsive media, deliberate aspect ratios and crops, lazy loading below the first viewport, visible focus, keyboard and touch paths, and bounded animation work. Use the existing source-bound copy rules for all visible text.

Motion must support viewing sequence or theme. Prefer CSS for simple hover and focus states. Use script-driven animation only when the mechanism requires it. Under `prefers-reduced-motion: reduce`, remove scrubbed, pinned, continuous, and pointer-dependent movement and render final states immediately.

## Verification

Run the production build. Verify desktop and phone, complete-page scrolling, interaction states, JavaScript failure tolerance, static first frame, reduced motion, image decoding, text overflow, contrast, focus, touch, cleanup, loading, and performance risks.

Keep reference evidence, mechanism evidence, prototype evidence, and production evidence distinct. Denpa validates originality and mechanism traceability; it does not seek pixel equivalence with the reference site.

The publication is an editorial object, not a screenshot contact sheet. Verify image-size rhythm, distinct image identity, Work-specific composition, and text-to-image balance before release.
