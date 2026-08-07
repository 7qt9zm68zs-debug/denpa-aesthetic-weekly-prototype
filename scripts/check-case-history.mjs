import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { readHistoryIndex } from "./history-reader.mjs";

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const [works, historical] = await Promise.all([
    json(resolve(issueDir, "works.json")),
    readHistoryIndex("work-comparison", issue.issueNumber)
  ]);
  const historicalIds = new Set(historical.map((work) => work.workId));
  const historicalUrls = new Set(historical.flatMap((work) => [work.canonicalUrl, work.originalUrl]));
  const creators = new Set();
  const domains = new Map();
  for (const work of works) {
    if (historicalIds.has(work.workId) || historicalUrls.has(work.canonicalUrl) || historicalUrls.has(work.originalUrl)) {
      throw new Error(`Repeated formal case: ${work.workId}`);
    }
    const creatorKey = `${work.creator}|${work.studio ?? ""}`.toLowerCase();
    if (creators.has(creatorKey)) throw new Error(`Creator or studio appears twice: ${work.creator}`);
    creators.add(creatorKey);
    const domain = new URL(work.canonicalUrl).hostname;
    domains.set(domain, (domains.get(domain) ?? 0) + 1);
    if (domains.get(domain) > 2) throw new Error(`Source platform contributes more than two cases: ${domain}`);
  }
  console.log(`Case history valid: ${works.length} works`);
} catch (error) {
  fail(error);
}
