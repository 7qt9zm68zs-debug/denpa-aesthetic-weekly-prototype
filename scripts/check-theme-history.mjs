import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { readHistoryIndex } from "./history-reader.mjs";

const normalize = (value) => String(value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
function overlap(left, right) {
  const a = new Set(normalize(left).match(/[a-z0-9]{4,}/g) ?? []); const b = new Set(normalize(right).match(/[a-z0-9]{4,}/g) ?? []);
  if (!a.size || !b.size) return 0; return [...a].filter((token) => b.has(token)).length / Math.min(a.size, b.size);
}
try {
  const issueDir = issueArg(); const previous = await readHistoryIndex("theme-comparison");
  let theme;
  if (existsSync(resolve(issueDir, "theme-meta.json"))) theme = await json(resolve(issueDir, "theme-meta.json"));
  else {
    const [archive, proposals] = await Promise.all([json(resolve(issueDir, "topic-archive.json")), json(resolve(issueDir, "topic-proposals.json"))]);
    const selected = proposals.proposals.find((proposal) => proposal.id === archive.selectedThemeId); if (!selected) throw new Error("selected theme is missing from topic proposals");
    theme = { themeTitle: selected.publicTitle, normalizedThemeId: selected.id, centralQuestion: selected.commonMechanism, primaryDimension: selected.routeId };
  }
  for (const item of previous) {
    const names = [item.themeTitle, ...(item.aliases ?? [])].map(normalize);
    if (names.includes(normalize(theme.themeTitle)) || item.normalizedThemeId === theme.normalizedThemeId) throw new Error(`Theme duplicates issue ${item.issueNumber}: ${item.themeTitle}`);
    if (normalize(item.centralQuestion) === normalize(theme.centralQuestion) || overlap(item.centralQuestion, theme.centralQuestion) >= 0.8) throw new Error(`Theme mechanism is too similar to issue ${item.issueNumber}: ${item.themeTitle}`);
  }
  console.log(`Theme history valid: ${theme.normalizedThemeId}`);
} catch (error) { fail(error); }
