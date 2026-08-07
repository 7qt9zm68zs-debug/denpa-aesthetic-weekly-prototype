import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import designReferenceSchema from "../schemas/design-reference.schema.json" with { type: "json" };
import referenceBoardSchema from "../schemas/reference-board.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { readWorkflowState, assertWorkflowStatus, isFormalIssue } from "./phase-gate.mjs";
import { isSystemTest } from "./issue-mode.mjs";

try {
  const issueDir = issueArg();
  const [issue, board] = await Promise.all([
    json(resolve(issueDir, "issue.json")),
    json(resolve(issueDir, "reference-board.json"))
  ]);
  if (isFormalIssue(issue)) {
    const state = await readWorkflowState(issueDir);
    if (!state || !["awaiting-art-direction-confirmation", "approved-for-layout"].includes(state.status)) throw new Error(`设计参考阶段状态无效: ${state?.status}`);
  }
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  ajv.addSchema(designReferenceSchema);
  const validate = ajv.compile(referenceBoardSchema);
  if (!validate(board)) throw new Error(`reference-board Schema 失败: ${ajv.errorsText(validate.errors)}`);
  if (board.issueNumber !== issue.issueNumber) throw new Error("reference-board issueNumber 与 issue.json 不一致");
  if (!isSystemTest(issue)) {
    if (board.references.length < 3 || board.references.length > 5) throw new Error(`设计参考必须为 3～5 个，当前 ${board.references.length}`);
    if (board.references.some((reference) => !reference.actualViewed)) throw new Error("设计参考必须全部实际查看");
    const responsibilities = new Set(board.references.flatMap((reference) => reference.responsibilities ?? [reference.responsibility]).filter(Boolean));
    if (responsibilities.size < 3) throw new Error("Design references must cover at least three responsibilities");
  }
  console.log(`Reference board valid: ${board.references.length} references`);
} catch (error) { fail(error); }
