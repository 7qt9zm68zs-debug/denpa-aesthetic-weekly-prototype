import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/topic-proposals.schema.json" with { type: "json" };
import { fail, issueArg, skillRoot } from "./common.mjs";

try {
  const issueDir = issueArg(); const data = JSON.parse(await readFile(resolve(issueDir, "topic-proposals.json"), "utf8"));
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema); if (!validate(data)) throw new Error(`topic proposals are invalid: ${validate.errors?.map((item) => item.message).join(", ")}`);
  const integrity = spawnSync(process.execPath, [resolve(skillRoot, "scripts", "validate-topic-integrity.mjs"), "--issue", issueDir], { encoding: "utf8" });
  if (integrity.status !== 0) throw new Error(integrity.stdout || integrity.stderr);
  const html = await readFile(resolve(issueDir, "topic-proposals.html"), "utf8"); if (!html.includes('lang="zh-CN"')) throw new Error("topic proposals must be Chinese");
  for (const proposal of data.proposals) if (!html.includes(`data-proposal-id="${proposal.id}"`)) throw new Error(`proposal page omits ${proposal.id}`);
  console.log("Topic proposals valid");
} catch (error) { fail(error); }
