import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { assertWorkflowStatus, isFormalIssue, readWorkflowState } from "./phase-gate.mjs";
import { createChallenge } from "./workflow-records.mjs";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const list = (items) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
function requireGate(script, issueDir) {
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, script), "--issue", issueDir], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${script} blocked design research\n${result.stdout}\n${result.stderr}`);
}
try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json")); assertWorkflowStatus(await readWorkflowState(issueDir), "preparing-design-research", issueDir);
  if (isFormalIssue(issue)) for (const script of ["validate-research-routes.mjs", "check-medium-distribution.mjs"]) requireGate(script, issueDir);
  const data = await json(resolve(issueDir, "design-research-package.json"));
  const cards = data.packages.map((item, index) => `<section data-design-package-id="${esc(item.id)}"><p>Direction ${index + 1}</p><h1>${esc(item.name)}</h1><div class="reference"><img src="${esc(item.reference.desktopScreenshot)}" alt="reference desktop"><img src="${esc(item.reference.mobileScreenshot)}" alt="reference mobile"></div><h2>Observed facts</h2>${list(item.observedFacts)}<h2>Transferable mechanisms</h2>${item.mechanisms.map((m) => `<article><b>${esc(m.decision)}</b><h3>${esc(m.name)}</h3><p>${esc(m.pageLocation)}</p><p>${esc(m.observedFact)}</p><p>${esc(m.transferableInference)}</p><img src="${esc(m.evidenceScreenshot)}" alt="${esc(m.name)} evidence"></article>`).join("")}<h2>Do not copy</h2>${list(item.nonCopyBoundaries)}<h2>Structural proposal</h2><p>${esc(item.structureProposal.summary)}</p><p>${esc(item.structureProposal.desktopDirection)}</p><p>${esc(item.structureProposal.mobileDirection)}</p></section>`).join("");
  const placeholder = "<!-- CONFIRMATION-START --><div class=\"gate\">Awaiting confirmation</div><!-- CONFIRMATION-END -->";
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Design directions</title><style>*{box-sizing:border-box}body{margin:0;background:#edf0ea;color:#171a18;font-family:system-ui,sans-serif}section,header{padding:clamp(24px,5vw,72px);border-bottom:1px solid}h1{font:500 clamp(42px,6vw,84px)/.95 Georgia,serif;margin:0 0 26px}.reference{display:grid;grid-template-columns:2fr 1fr;gap:16px}.reference img,article img{width:100%;display:block}article{display:grid;grid-template-columns:8rem 1fr 1fr;gap:14px;border-top:1px solid;padding:16px 0}article img{grid-column:3;grid-row:1/span 3}.gate{padding:24px;background:#173b36;color:#fff}@media(max-width:700px){.reference,article{display:block}article img{margin-top:12px}}</style><body><header><h1>Design directions</h1><p>Source facts and transferable inferences are separated. These are structural proposals, not full prototypes.</p></header>${cards}${placeholder}</body></html>`;
  await writeFile(resolve(issueDir, "design-proposals.html"), html);
  const challenge = await createChallenge(issueDir, issue.issueNumber, "art-direction", ["design-proposals.html", "design-research-package.json"], { designPackageIds: data.packages.map((item) => item.id) });
  await writeFile(resolve(issueDir, "design-proposals.html"), html.replace(placeholder, `<!-- CONFIRMATION-START --><div class="gate">Reply with one direction ID and confirmation number: ${challenge.confirmationNumber}</div><!-- CONFIRMATION-END -->`));
  console.log(`Design directions await confirmation: ${challenge.confirmationNumber}`);
} catch (error) { fail(error); }
