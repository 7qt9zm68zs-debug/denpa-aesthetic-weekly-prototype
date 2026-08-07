# DENPA Aesthetic Weekly

> 从真实作品出发、以证据约束选材、由人控制关键决策，并将形式机制转译为网页编辑语言的本地 AI 刊物生成 Skill。

**English summary:** DENPA Aesthetic Weekly is a local-first, evidence-bound AI editorial Skill. It researches real works through seeded independent routes, binds selected imagery to canonical Works and sources, delays theme formation until material is observed, and turns transferable artistic mechanisms into responsive editorial webpages through explicit human checkpoints.

## 本期成功原型

本仓库只随附一次完成确认的公开展示：**DENPA 001《规则先于风格》**。它采用 `spatial-sequence` 的阅读结构，涵盖 20 件经确认作品；不包含此前的候选池、失败页面、缓存或旧期刊素材。

![DENPA 001《规则先于风格》刊物首页](assets/readme/denpa-001-cover-desktop.png)

<p align="center">
  <img src="assets/readme/denpa-001-cover-mobile.png" alt="DENPA 001《规则先于风格》移动端首页" width="24%" />
</p>

首页标题是本期刊物的第一视口信号：**规则先于风格**。它先让读者进入一个由材料、空间和判断构成的阅读场，再展开作品与证据，而不是把刊物做成作品目录。

![DENPA 001《规则先于风格》主线刊物桌面截图](assets/readme/denpa-001-mainline-desktop.png)

<p align="center">
  <img src="assets/readme/denpa-001-spatial-sequence.png" alt="DENPA 001 空间序列段落截图" width="72%" />
  <img src="assets/readme/denpa-001-mainline-mobile.png" alt="DENPA 001 移动端截图" width="22%" />
</p>

本期经由材料、艺术方向与原型三次人工确认后进入主线。截图只用于展示原型的编辑结果；其中出现的作品图像属于各自权利人，仓库不分发本期的原始素材包或可独立提取的作品图像。

## 它解决什么问题

普通的“让 AI 搜索素材并做一个网页”容易得到表面完整、实际失真的结果：同一图像被重新裁切后当作新素材；作品、图片、来源与文案错配；不同研究路线回到同一类网站；或先拟定主题再寻找方便佐证的图片。

DENPA 的重点不是让模型写得更像编辑，而是改变任务结构：研究、证据、选择、设计和验收都留下可检查的中间产物；当材料不足或不可核验时，流程可以诚实停止。

## 方法

```text
真实作品与可见素材
        ↓
盲观察与证据记录
        ↓
发现作品间的可见关系
        ↓
形成三个主题方向
        ↓
人工选择主题
        ↓
扩展与核验材料
        ↓
研究设计机制并生成结构方向
        ↓
人工确认后制作原型和正式刊物
```

主题不是搜索前的答案，而是对已观察材料关系的后期命名。设计也不是固定模板换图：系统先确认材料及其关系，再研究三个结构不同的编辑参考，最后只执行人工确认的一条方向。

### 四个人工门禁

1. **主题确认**：查看三条独立研究路线形成的方向。
2. **材料确认**：检查 Work、Asset、来源、证据、重复项与风险。
3. **艺术方向确认**：比较三个结构不同的设计研究方向。
4. **原型确认**：检查选定方向的桌面与移动端可运行原型。

只有四份确认记录齐全时，正式构建与最终 QA 才能继续。

## 两种使用方式

### 漫游搜索

不指定题目时，可以只提供你的审美偏好，让 Skill 在三条隔离路线中自行漫游：从作品/机构、形式机制和跨媒介关系进入不同领域，记录实际访问页面与候选顺序，再从观察到的可见关系生成三个方向。

漫游不是随机丢关键词。它会受到研究种子、领域顺序、来源类型、跳转策略和停止条件的约束；当证据不足时可以停止，而不是为了凑数量继续填充。

### 定向搜索

你也可以直接说出想研究的方向，例如：

```text
我想研究“规则如何变成空间”的作品，优先寻找能迁移到网页阅读的视觉、交互和信息组织手法；不要只找游戏，也不要用相似颜色或题材代替机制。
```

这个方向会作为研究约束，而不是替代研究过程。Skill 仍然执行独立路线、盲观察、来源核验、候选去重与人工确认；如果方向与实际材料不成立，会报告边界或证据不足，而不是强行证明它成立。

## 搜索质量与路径依赖保障

“漫游”和“定向”共享同一组质量约束：

- **种子化路线**：每期先生成研究种子，确定三条路线的领域顺序、来源类别、查询结构与候选顺序，避免每次都沿着模型最熟悉的路径展开。
- **路线隔离**：`work-institution`、`formal-mechanism`、`cross-medium` 分开记录查询、页面、候选和拒绝原因，至少覆盖计划中的多个领域。
- **材料先行**：先看真实作品与可见素材，完成盲观察后才形成主题，降低“先有结论、再找证据”的路径依赖。
- **来源回溯**：聚合站可以用于发现，但正式证据回到作者、工作室、机构或项目官方来源；每个正式 Asset 都绑定原图或有时间戳的视频帧。
- **独立核验**：生产者与验证者必须使用不同运行 ID 和上下文；引文必须存在于本地来源快照中。
- **身份与重复控制**：Work、Asset、原图 URL、来源哈希和感知近似图都进入检查，跨方向不能复用同一 Work 或 Asset。
- **下游复检**：材料确认、设计方向、原型和最终发布步骤会重新运行研究路线、证据、素材分布与 QA 门禁，旧确认不能掩盖新的错配。

因此，搜索质量不是由一句“符合偏好”保证的，而是由路线轨迹、来源绑定、可见证据、独立核验和可停止状态共同保证的。它不能替人判断作品是否真正打动人，但能让判断建立在可追溯材料上。

## 核心关系

```text
Work
 ├─ belongs to one discovery route
 ├─ has one or more Evidence records
 └─ owns one or more Assets

Asset
 ├─ belongs to exactly one Work
 ├─ points to an original source image or timestamped video frame
 ├─ stores a local file, hash, and capture receipt
 └─ cannot be a full webpage, browser, or player screenshot

Evidence
 ├─ binds Work + Asset + source URL + page location
 ├─ stores observation and quoted text
 └─ requires an isolated verifier context
```

## 反捷径机制

- Work、Asset、Source、Evidence 使用唯一关系，避免自由复制说明文字。
- 同一路径、同一文件、同一 SHA-256、相同原图身份与感知近似内容都会被检查。
- 三个主题方向之间禁止复用 Work 或 Asset。
- 正式素材必须覆盖至少三个作品领域与两条独立路线。
- 整页网页、搜索结果、浏览器界面与播放器界面仅能充当来源证据，不能进入正式刊物；正式图像必须是可解码的原图、指定图像元素裁切，或有时间戳的直接视频帧。
- 生产者和验证者必须使用不同运行 ID 与不同上下文。
- 下游设计和完成步骤会重新运行研究路线与材料分布门禁，旧确认不能掩盖后续异常。

## 开发轨迹

这个原型经历了数轮收敛：早期版本暴露出“图片存在但并非可读作品材料”、版式像容器而非编辑推进、主题先行导致材料沦为佐证等问题。后续开发没有保留这些失败案例，而是把它们转化为长期规则：材料先行、独立研究路线、canonical Work/Asset 绑定、显式素材采集收据、三种结构方向，以及两轮桌面/移动端 QA。

当前版本仍要求人来判断作品是否真正成立；自动化负责的是让已知的捷径和错配更难混入流程。

## 本地运行

环境要求：Node.js、npm，以及项目依赖中声明的 Astro、AJV、Sharp 和 Playwright。

```bash
npm install
npm test
```

所有正式命令需要显式指定 issue 目录：

```bash
npm run research:seed -- --issue <issue-path>
npm run build:topic-proposals -- --issue <issue-path>
npm run build:material-review -- --issue <issue-path>
npm run build:design-review -- --issue <issue-path>
npm run build:design-execution -- --issue <issue-path>
npm run build:prototype-review -- --issue <issue-path>
npm run complete:formal -- --issue <issue-path>
```

详见 [SKILL.md](SKILL.md) 以及 `references/` 中的研究、素材、设计和 QA 规则。

## 当前验证

- 49 项自动化测试通过，日期为 2026 年 8 月 7 日。
- 测试覆盖来源与素材绑定、重复与近似图检查、独立路线、证据隔离、网页截图阻断、设计方向差异、两轮 QA 与输出安全性。
- 默认只产生本地产物；本仓库不包含旧案例和原始作品素材包。

## 已知限制

- 自动化门禁能阻止已知作弊路径，不能证明审美质量。
- 搜索质量依赖来源可访问性、版权条件和平台变化。
- 独立上下文降低路径依赖，但不保证真正独立的知识和判断。
- 图片与视频素材的使用条件必须逐项核验；展示截图不构成作品图像的重新授权。

## 许可证与来源

本仓库尚未授予代码的开源许可证。第三方依赖见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。刊物中出现的作品图像、名称与相关素材属于各自权利人。
