export const forbiddenPhrases = [
  "本次搜集了", "以下是", "通过分析可以看出", "值得注意的是", "该案例的核心亮点是",
  "可以为你的项目提供", "总的来说", "综上所述", "希望这些内容对你有所帮助",
  "本期报告", "我们从多个维度进行了分析", "本次任务", "本次生成", "根据以上分析",
  "建议如下", "结论", "完成情况", "入选理由", "评分为", "本次共找到", "作为 AI", "作为一个模型"
];

export const vaguePraise = ["高级", "震撼", "极具设计感", "颠覆", "革命", "沉浸感十足", "视觉盛宴"];

export const readerFacingInternalPhrases = [
  "未 clone", "未克隆", "未安装", "未执行", "只读研究", "开发者注释",
  "等待构建", "等待截图", "组件测试", "系统测试", "练习只改变", "分钟练习"
];

export function findForbidden(text: string): string[] {
  return forbiddenPhrases.filter((phrase) => text.includes(phrase));
}

export function findReaderFacingInternal(text: string): string[] {
  return readerFacingInternalPhrases.filter((phrase) => text.includes(phrase));
}
