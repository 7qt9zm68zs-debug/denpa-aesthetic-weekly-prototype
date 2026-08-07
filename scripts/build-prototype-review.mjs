import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { assertWorkflowStatus, readWorkflowState } from "./phase-gate.mjs";
import { createChallenge } from "./workflow-records.mjs";
try {
  const issueDir = issueArg(); const issue = await json(resolve(issueDir, "issue.json")); assertWorkflowStatus(await readWorkflowState(issueDir), "preparing-prototype", issueDir);
  const data = await json(resolve(issueDir, "design-execution-package.json")); const p = data.prototype; const placeholder = "<!-- CONFIRMATION-START --><div class=\"gate\">Awaiting confirmation</div><!-- CONFIRMATION-END -->";
  const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#edf0ea;color:#171a18;font:16px/1.6 system-ui}main{padding:clamp(24px,5vw,72px);max-width:1100px}img{display:block;max-width:100%;margin:20px 0}.gate{padding:24px;background:#173b36;color:#fff}</style><body><main><h1>Prototype review</h1><p>${data.themeFit}</p><p>${data.assetStrategy}</p><p><a href="${p.entryPath}">Open prototype</a></p><img src="${p.desktopScreenshot}" alt="prototype desktop"><img src="${p.mobileScreenshot}" alt="prototype mobile"></main>${placeholder}</body></html>`;
  await writeFile(resolve(issueDir, "prototype-review.html"), html); const challenge = await createChallenge(issueDir, issue.issueNumber, "prototype", ["prototype-review.html", "design-execution-package.json"], { prototypeReviews: ["approved"] });
  await writeFile(resolve(issueDir, "prototype-review.html"), html.replace(placeholder, `<!-- CONFIRMATION-START --><div class="gate">Reply with the confirmation number: ${challenge.confirmationNumber}</div><!-- CONFIRMATION-END -->`)); console.log(`Prototype awaits confirmation: ${challenge.confirmationNumber}`);
} catch (error) { fail(error); }
