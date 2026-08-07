import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { skillRoot } from "./common.mjs";

const outputRoot = "D:\\DenpaVisualIndex";
for (const part of ["config", "research", "research/case-studies", "issues", "source-cache", "logs"]) {
  await mkdir(resolve(outputRoot, part), { recursive: true });
}

const configPath = resolve(outputRoot, "config/local.json");
const expected = { outputRoot, publicationMode: "private-study", language: "zh-CN", manualOnly: true };
try {
  const current = JSON.parse(await readFile(configPath, "utf8"));
  if (current.manualOnly !== true) throw new Error("local.json 必须保持 manualOnly: true");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  await writeFile(configPath, `${JSON.stringify(expected, null, 2)}\n`);
}
console.log(`Workspace ready: ${outputRoot}`);
console.log(`Skill root: ${skillRoot}`);
