import test from "node:test";
import assert from "node:assert/strict";
import { findForbidden, findReaderFacingInternal } from "../src/lib/forbiddenPhrases";

test("forbidden editorial phrases are detected", () => {
  assert.deepEqual(findForbidden("本次生成的本期报告"), ["本期报告", "本次生成"]);
  assert.deepEqual(findForbidden("门先压窄视线，再放出空间。"), []);
});

test("reader-facing internal production notes are detected", () => {
  assert.deepEqual(findReaderFacingInternal("本期未克隆，也未执行仓库代码。"), ["未克隆", "未执行"]);
  assert.deepEqual(findReaderFacingInternal("曲线把颜色变化拉成连续的地形。"), []);
});
