import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { skillRoot } from "./common.mjs";
import { launchBrowser } from "./launch-browser.mjs";

const checks = [];
const commands = [
  ["Node", "node", ["--version"]],
  ["npm", process.env.npm_execpath ? process.execPath : process.platform === "win32" ? (process.env.ComSpec ?? "cmd.exe") : "npm", process.env.npm_execpath ? [process.env.npm_execpath, "--version"] : process.platform === "win32" ? ["/d", "/s", "/c", "npm --version"] : ["--version"]],
  ["Git", "git", ["--version"]]
];
for (const [name, command, args] of commands) {
  try { checks.push([name, true, execFileSync(command, args, { encoding: "utf8" }).trim()]); }
  catch (error) { checks.push([name, false, error.message]); }
}
try { await access(skillRoot, constants.R_OK | constants.W_OK); checks.push(["Local read/write", true, skillRoot]); }
catch (error) { checks.push(["Local read/write", false, error.message]); }
try {
  const response = await fetch("https://registry.npmjs.org/astro", { signal: AbortSignal.timeout(20000) });
  checks.push(["Network", response.ok, `HTTP ${response.status}`]);
} catch (error) { checks.push(["Network", false, error.message]); }
try {
  const { browser, label } = await launchBrowser();
  await browser.close();
  checks.push(["Browser automation", true, `Playwright via ${label}`]);
} catch (error) { checks.push(["Browser automation", false, error.message]); }

for (const [name, ok, detail] of checks) console.log(`${ok ? "PASS" : "FAIL"}\t${name}\t${detail}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
