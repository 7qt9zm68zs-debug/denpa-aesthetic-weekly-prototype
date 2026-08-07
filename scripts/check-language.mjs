import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { findForbidden, findReaderFacingInternal, vaguePraise } from "../src/lib/forbiddenPhrases.ts";
import { fail, issueArg } from "./common.mjs";
import { issueOutput, isFormalIssue } from "./issue-mode.mjs";

try {
  const issueDir = issueArg();
  const text = await readFile(resolve(issueDir, "issue.json"), "utf8");
  const issue = JSON.parse(text);
  const forbidden = findForbidden(text);
  if (forbidden.length) throw new Error(`禁用短语: ${forbidden.join("、")}`);
  const vague = vaguePraise.filter((phrase) => text.includes(phrase));
  if (vague.length) throw new Error(`空泛赞美需改写为具体证据: ${vague.join("、")}`);
  const destination = issueOutput(issue);
  const htmlPath = resolve(destination.root, destination.name, "index.html");
  if (isFormalIssue(issue) && existsSync(htmlPath)) {
    const html = await readFile(htmlPath, "utf8");
    const internal = findReaderFacingInternal(html);
    if (internal.length) throw new Error(`前台包含内部制作语言: ${internal.join("、")}`);
  }
  console.log("Language valid");
} catch (error) { fail(error); }
