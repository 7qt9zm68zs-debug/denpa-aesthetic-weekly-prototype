import { resolve } from "node:path";
import { skillRoot } from "./common.mjs";

export async function launchBrowser() {
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(skillRoot, ".playwright-browsers");
  const { chromium } = await import("playwright");
  const attempts = [
    { label: "project Chromium", options: { headless: true } },
    { label: "system Microsoft Edge", options: { headless: true, channel: "msedge" } },
    { label: "system Google Chrome", options: { headless: true, channel: "chrome" } }
  ];
  const errors = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options);
      return { browser, label: attempt.label };
    } catch (error) {
      errors.push(`${attempt.label}: ${error.message.split("\n")[0]}`);
    }
  }
  throw new Error(`Playwright 无可用浏览器\n${errors.join("\n")}`);
}
