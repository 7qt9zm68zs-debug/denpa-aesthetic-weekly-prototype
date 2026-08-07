import { test, expect } from "@playwright/test";

test("system issue has no horizontal overflow", async ({ page }) => {
  await page.goto("http://127.0.0.1:4173");
  const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client + 1);
  await expect(page.locator("h1")).toContainText("系统");
});
