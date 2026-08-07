import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fail, skillRoot } from "./common.mjs";

const ignoredDirectories = new Set([".git", ".npm-cache", ".playwright-browsers", "node_modules"]);
const ignoredFiles = new Set(["package-lock.json"]);
const forbiddenTopLevel = ["examples", "docs", "templates", ".astro", "dist"];
const forbiddenFilePatterns = [
  /(?:^|[\\/])issue-\d{3}(?:[.\\/-]|$)/i,
  /(?:^|[\\/])Issue\d{3}\.(?:astro|tsx?|jsx?|css)$/i,
  /generate-(?:issue|forward-test)/i,
  /run-forward-acceptance/i,
  /acceptance-report|development-log/i
];
const forbiddenContentPatterns = [
  { name: "fixed formal issue number", pattern: /issueNumber\s*[":=]\s*["'](?!000)[0-9]{3}["']/g },
  { name: "fixed issue directory", pattern: /issue-00[1-9](?:[^0-9]|$)/gi },
  { name: "bundled publication path", pattern: /examples[\\/]issue-/gi },
  { name: "issue-specific generator", pattern: /generate-issue-00[1-9]/gi }
];
const externalRuntimePattern = /D:[\\/]+skills[\\/]+(?:design|depart|build)(?:[\\/]|$)/i;
const textExtensions = new Set([".astro", ".css", ".html", ".js", ".json", ".md", ".mjs", ".ts", ".tsx", ".yaml", ".yml"]);

async function collect(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collect(path));
    else if (!ignoredFiles.has(entry.name)) files.push(path);
  }
  return files;
}

try {
  const problems = [];
  for (const name of forbiddenTopLevel) {
    if (existsSync(resolve(skillRoot, name))) problems.push(`unexpected bundled content directory: ${name}`);
  }
  if (existsSync(resolve(skillRoot, "public", "styles.css"))) problems.push("generated public stylesheet must not remain inside the Skill");
  const generatedRoot = resolve(skillRoot, "public", "generated");
  if (existsSync(generatedRoot)) {
    const generatedFiles = (await collect(generatedRoot)).filter((path) => !path.endsWith(".gitkeep"));
    if (generatedFiles.length) problems.push("generated publication assets remain inside the Skill");
  }

  for (const path of await collect(skillRoot)) {
    const local = relative(skillRoot, path).replaceAll("\\", "/");
    if (forbiddenFilePatterns.some((pattern) => pattern.test(local))) {
      problems.push(`issue-specific file: ${local}`);
      continue;
    }
    const extension = `.${local.split(".").at(-1)?.toLowerCase()}`;
    if (!textExtensions.has(extension)) continue;
    const text = await readFile(path, "utf8");
    if (!["THIRD_PARTY_NOTICES.md", "docs/frontend-assimilation-plan.md"].includes(local) && externalRuntimePattern.test(text)) problems.push(`external development reference used at runtime: ${local}`);
    for (const rule of forbiddenContentPatterns) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(text)) problems.push(`${rule.name}: ${local}`);
    }
  }

  if (problems.length) throw new Error(`Skill purity check failed:\n${[...new Set(problems)].join("\n")}`);
  console.log("Skill purity check passed");
} catch (error) {
  fail(error);
}
