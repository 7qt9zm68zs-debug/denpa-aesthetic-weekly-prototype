import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fail, issueArg } from "./common.mjs";

try {
  const root = issueArg();
  const css = await readFile(resolve(fileURLToPath(new URL("..", import.meta.url)), "src/styles/layouts.css"), "utf8");
  const rule = css.match(/[^{}]*img[^{}]*\{[^}]*\}/gi)?.join("\n") ?? "";
  if (/filter\s*:\s*(?!none\b)[^;}]+/i.test(rule)) throw new Error("formal image CSS filter must be none");
  if (/mix-blend-mode\s*:\s*(?!normal\b)[^;}]+/i.test(rule)) throw new Error("formal image CSS mix-blend-mode must be normal");
  if (/opacity\s*:\s*(?!1(?:\.0+)?\b)[^;}]+/i.test(rule)) throw new Error("formal image CSS opacity must be 1");
  console.log(`Formal image CSS purity passed: ${root}`);
} catch (error) { fail(error); }
