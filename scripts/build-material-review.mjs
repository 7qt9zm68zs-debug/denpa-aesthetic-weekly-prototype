import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { assertWorkflowStatus, readWorkflowState } from "./phase-gate.mjs";
import { createChallenge } from "./workflow-records.mjs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptDir = fileURLToPath(new URL(".", import.meta.url));
async function requireCheck(script, issueDir) {
  await new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [resolve(scriptDir, script), "--issue", issueDir], { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolvePromise() : reject(new Error(`${script} failed before material review`)));
  });
}
try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json")); assertWorkflowStatus(await readWorkflowState(issueDir), "preparing-materials", issueDir);
  for (const script of ["validate-research.mjs", "validate-evidence.mjs", "validate-research-routes.mjs", "check-assets.mjs", "check-duplicate-assets.mjs", "check-medium-distribution.mjs"]) await requireCheck(script, issueDir);
  const manifest = await json(resolve(issueDir, "asset-manifest.json")); const formal = manifest.assets.filter((asset) => asset.status === "formal");
  if (formal.length < 8 || formal.length > 12) throw new Error(`materials review requires 8-12 formal Assets; found ${formal.length}`);
  const rows = formal.map((asset) => `<article data-asset-id="${asset.id}"><img src="${asset.localPath}" alt="${asset.alt}"><p>${asset.workId} / ${asset.id}</p><p>${asset.sourcePage}</p><p>${asset.selectionRationale}</p><p>${asset.evidenceIds.join(", ")}</p></article>`).join("");
  const placeholder = "<!-- CONFIRMATION-START --><div class=\"gate\">Awaiting confirmation</div><!-- CONFIRMATION-END -->";
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:14px/1.5 system-ui;background:#f2efe7;color:#171916}header,main{padding:clamp(24px,5vw,72px)}main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}article{border-top:1px solid;padding-top:8px}img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.gate{padding:24px;background:#173b36;color:#fff}@media(max-width:700px){main{grid-template-columns:1fr}}</style><body><header><h1>Formal material review</h1><p>Each image is shown with its Work binding, source, rationale, and evidence IDs.</p></header><main>${rows}</main>${placeholder}</body></html>`;
  await writeFile(resolve(issueDir, "material-review.html"), html); const challenge = await createChallenge(issueDir, issue.issueNumber, "materials", ["material-review.html", "asset-manifest.json", "work-records.json", "evidence-records.json"], { materialReviews: ["approved"] });
  await writeFile(resolve(issueDir, "material-review.html"), html.replace(placeholder, `<!-- CONFIRMATION-START --><div class="gate">Reply with the confirmation number: ${challenge.confirmationNumber}</div><!-- CONFIRMATION-END -->`)); console.log(`Materials await confirmation: ${challenge.confirmationNumber}`);
} catch (error) { fail(error); }
