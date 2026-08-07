import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { issueOutput } from "./issue-mode.mjs";
import { staticServer } from "./server-lib.mjs";
import { launchBrowser } from "./launch-browser.mjs";

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const destination = issueOutput(issue);
  const outputDir = resolve(destination.root, destination.name);
  const port = 4178;
  const server = await staticServer(outputDir, port);
  const { browser, label } = await launchBrowser();
  try {
    for (const view of [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${port}`, { waitUntil: "networkidle" });
      await page.screenshot({ path: resolve(outputDir, `preview-${view.name}.png`), fullPage: false });
      await context.close();
    }
  } finally {
    await browser.close();
    await new Promise((done) => server.close(done));
  }
  console.log(`Previews captured with ${label}: ${outputDir}`);
} catch (error) { fail(error); }
