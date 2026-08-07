import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export const skillRoot = resolve(import.meta.dirname, "..");

export function issueArg() {
  const index = process.argv.indexOf("--issue");
  if (index < 0 || !process.argv[index + 1]) throw new Error("缺少 --issue <path>");
  const path = resolve(skillRoot, process.argv[index + 1]);
  if (!existsSync(path)) throw new Error(`issue 路径不存在: ${path}`);
  return path;
}

export async function json(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function fail(error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
