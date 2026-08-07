import { resolve } from "node:path";

export const ISSUE_MODES = ["formal", "system-test", "editorial-prototype"];

export function getIssueMode(issue) {
  const mode = issue?.issueMode;
  if (!ISSUE_MODES.includes(mode)) throw new Error(`issueMode 无效: ${mode ?? "missing"}`);
  if (mode === "formal" && issue.issueNumber === "000") throw new Error("正式刊物不得使用期号 000");
  if (mode !== "formal" && issue.issueNumber !== "000") throw new Error("测试和编辑原型必须使用期号 000");
  return mode;
}

export const isFormalIssue = (issue) => getIssueMode(issue) === "formal";
export const isSystemTest = (issue) => getIssueMode(issue) === "system-test";
export const isEditorialPrototype = (issue) => getIssueMode(issue) === "editorial-prototype";

export function issueOutput(issue) {
  const mode = getIssueMode(issue);
  if (mode === "formal") return { root: resolve("D:/DenpaVisualIndex/issues"), name: `${issue.issueNumber}-${issue.slug}` };
  const testRoot = process.env.DENPA_TEST_OUTPUT_ROOT ? resolve(process.env.DENPA_TEST_OUTPUT_ROOT) : resolve("D:/DenpaVisualIndex/test-issues");
  return { root: testRoot, name: mode === "system-test" ? "000-system-test" : "000-editorial-prototype" };
}

export function assertDistinctIssueOutput(issueDir, issue) {
  const destination = issueOutput(issue);
  const outputDir = resolve(destination.root, destination.name);
  if (resolve(issueDir) === outputDir) throw new Error("Issue input directory must not be the formal output directory; choose a distinct input workspace before building");
  return outputDir;
}
