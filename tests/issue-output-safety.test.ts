import test from "node:test";
import assert from "node:assert/strict";
import { assertDistinctIssueOutput } from "../scripts/issue-mode.mjs";

const issueNumber = String(5).padStart(3, "0");
const formalIssue = { issueMode: "formal", issueNumber, slug: "probe-final" };

test("formal build refuses an input directory that is also its output directory", () => {
  assert.throws(
    () => assertDistinctIssueOutput(`D:/DenpaVisualIndex/issues/${issueNumber}-probe-final`, formalIssue),
    /must not be the formal output directory/
  );
});

test("formal build accepts a separate input workspace", () => {
  assert.equal(
    assertDistinctIssueOutput(`D:/DenpaVisualIndex/input/${issueNumber}-probe-audit`, formalIssue),
    `D:\\DenpaVisualIndex\\issues\\${issueNumber}-probe-final`
  );
});
