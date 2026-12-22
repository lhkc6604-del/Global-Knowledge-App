# 第五阶段 · 开发任务清单（分模块）

> 交付顺序（硬约束）：**先完成 H5 + 后台（统一后端/数据库/内容 API），微信小程序后续适配**，不得擅自颠倒。
> 每模块完成必须执行测试并提交 `docs/TEST_REPORT_STAGE5_M<n>.md`，再进入下一模块。
> 阻塞项（A/B/C/D/E）见 `STAGE5_GAP_ANALYSIS.md` §6；标注「⛔ 待拍板」的子任务在拍板前暂停，其余可先行。

## 模块总览

| 模块 | 名称 | 依赖 | 阻塞 | 状态 |
|---|---|---|---|---|
| M0 | 现状审计、差异清单与正式文档 | — | A（报告） | ✅ 完成（`STAGE5_DECISIONS.md` 解除 A–E） |
| M1 | 共享契约扩展（displayMode / contentHash / audioReading / 图表块） | M0 | — | ✅ 完成（`TEST_REPORT_STAGE5_M1.md`） |
| M2 | 统一数据库与数据访问层 | M1 | E（已拍板） | ✅ 完成（`TEST_REPORT_STAGE5_M2.md`） |
| M3 | 后台：展示形式单选 + 普通/动态内容编辑 + 信息图表块 | M1,M2 | — | ✅ 完成（`TEST_REPORT_STAGE5_M3.md`） |
| M4 | 语音适配层 + 生成状态机 + 版本一致校验 | M1,M2 | B,D（已拍板） | ✅ 完成（`TEST_REPORT_STAGE5_M4.md`） |
| M5 | 发布门禁增强（展示形式 + 语音就绪/一致 + 来源） | M3,M4 | B（已拍板） | ✅ 完成（`TEST_REPORT_STAGE5_M5.md`） |
| M6 | 一分钟同步机制与同步状态 | M4 | C（已拍板） | ✅ 完成（`TEST_REPORT_STAGE5_M6.md`） |
| M7 | H5：展示形式分流 + 听文章入口 + 悬浮播放器 + 段落高亮 | M1,M4,M5,M6 | B,C,D（已拍板） | ✅ 完成（`TEST_REPORT_STAGE5_M7.md`） |
| M8 | 后台：语音状态/试听/同步状态面板 + 端到端联调 | M3–M7 | — | ✅ 完成（`TEST_REPORT_STAGE5_M8.md`） |
| M9 | 全量回归测试、截图录屏、CI 与 PR 回传 | M1–M8 | — | ✅ 完成（见 `TEST_REPORT_STAGE5_M9.md`） |
| M10 | 微信小程序适配（朗读、后台续播、展示形式） | M9 | G、真机环境 | ⏸ 本阶段不做（硬约束：先 H5 + 后台） |

---

## M0 · 现状审计、差异清单与正式文档 ✅
- 交付：`STAGE5_STATUS_AUDIT.md`、`STAGE5_GAP_ANALYSIS.md`、`PRD.md`、`TECH_ARCHITECTURE.md`、`DATABASE_DESIGN.md`、`API_SPEC.md`、本清单。
- 验收：事实均经代码实读/实测；阻塞项明确列出；未擅自定稿未决规则。
- 测试报告：本轮命令复核记录见 `STAGE5_STATUS_AUDIT.md` §4。

## M1 · 共享契约扩展（不依赖拍板，可先行）
- 任务：
  1. `types.ts` 增 `DisplayMode`、`AudioReading`、`AudioReadingSegment`、`SyncStatus`、`contentHash` 字段，`BodyBlock` 增 `chart` 块。
  2. `hashing.ts` 实现正文规范化 + `contentHash`（纯函数，前后端共用）。
  3. `contracts.ts` 增语音/同步接口路径；`mock.ts` 为示例文章补 `displayMode`、`contentHash`、`audioReading` 与一条图表块。
- 验收：typecheck 全绿；contentHash 单测（正文变化→哈希变化、顺序规范化稳定）；现有 18 项测试不回归。
- 测试报告：`TEST_REPORT_STAGE5_M1.md`。

## M2 · 统一数据库与数据访问层 ⛔ E
- 任务：`db.ts` 连接与迁移（按 `DATABASE_DESIGN.md`）；`store.ts` 迁移到真实持久化且对外接口不变；`DATA_SOURCE` 切换 mock/real；种子初始化。
- 验收：重启后数据不丢失；H5 与后台读写同一库；公开接口仍强制过滤已发布。
- 测试报告：`TEST_REPORT_STAGE5_M2.md`。

## M3 · 后台：展示形式与内容编辑
- 任务：编辑器增「普通图文 / 动态图文」单选必填；按选择显示对应编辑区；信息图表块编辑（类型/数据/口径/单位/时间范围/来源/朗读替代文本）与预览；卡片点击按展示形式分流（联动 M7）。
- 验收：展示形式必填且互斥；图表块必填口径与来源；保存与列表正确回显。
- 测试报告：`TEST_REPORT_STAGE5_M3.md`。

## M4 · 语音适配层、生成状态机与版本一致 ⛔ B,D
- 任务：`tts/adapter.ts` + `mockAdapter.ts`（零成本可替换）；`voiceService`（none→generating→ready/failed/stale，绑定 contentHash，段落定位/时间轴）；正文变更→旧语音失效→重新生成→哈希一致校验；失败重试与错误状态。
- 验收：正文修改后旧版本自动 stale；生成后 `audioReading.contentHash === article.contentHash`；失败可重试；无密钥环境可用占位实现跑通。
- 测试报告：`TEST_REPORT_STAGE5_M4.md`。

## M5 · 发布门禁增强 ⛔ B
- 任务：`approve` 校验展示形式合法且内容完整、语音就绪且版本一致、背景音乐授权、来源完整；错误码 `PUBLISH_GATE_FAILED` 列出未通过项；前端提示。
- 验收：任一门禁不满足均无法发布；满足后正常发布；现有音频授权门禁不回归。
- 测试报告：`TEST_REPORT_STAGE5_M5.md`。

## M6 · 一分钟同步机制 ⛔ C
- 任务：`syncService`（仅版本一致后入队）、同步状态列与接口、`listPublic` 同步可见过滤、定时/延迟逻辑按拍板语义实现、审计记录。
- 验收：语音版本不一致不会同步；同步后 H5 可见；状态可查。
- 测试报告：`TEST_REPORT_STAGE5_M6.md`。

## M7 · H5：展示形式分流 + 听文章 + 悬浮播放器 + 高亮
- 任务：卡片按 `displayMode` 进入 `/article/:id` 或 `/dynamic/:id`；标题/导读后「听文章」入口；底部悬浮/迷你播放器（暂停继续、展开、进度拖动、倍速 0.8~2.0、上一段/下一段、收起/关闭）；正文段落同步高亮、手动滚动不抢控制；安全区与底部留白；音乐与朗读互斥；失败重试与降级；HMR 自动刷新验证。
- 验收：对照 `ARTICLE_AUDIO_READING_SPEC.md` §8 验收清单逐条通过；手机尺寸截图/录屏。
- 测试报告：`TEST_REPORT_STAGE5_M7.md`。

## M8 · 后台语音与同步面板 + 端到端联调
- 任务：编辑器语音分区显示状态/版本/试听/错误/重试；同步状态与预计可见时间；后台建稿→编辑→生成语音→发布→同步→H5 展示/朗读/收藏全链路联调。
- 验收：E2E 全链路通过；截图/录屏。
- 测试报告：`TEST_REPORT_STAGE5_M8.md`。

## M9 · 全量回归、证据与回传
- 任务：typecheck/lint/test/build/CI；全模块测试报告汇总；截图与连续录屏；更新 DEVELOPMENT.md；创建第五阶段 Issue/PR 并回传全部进展与阻塞项。
- 验收：CI `verify` 成功；DoD 逐条满足。

## M10 · 微信小程序适配（⏸ 本阶段不做）
- 待 H5 与后台验收通过后单独排期；含朗读、微信后台继续播放真机验证、展示形式同步；不在本阶段改动小程序代码。

---

## 实施前检查点
1. 产品负责人回复 **阻塞项 A**：提供 23 轮决策原文，或确认以现有 3 份规范 + 本次指令为唯一基准。
2. 产品负责人拍板 **B / C / D / E**（语音生成与检测逻辑、一分钟同步语义、TTS 服务、数据库选型）。
3. 确认后从 M1 起逐模块实施；未拍板模块不擅自开工，避免猜测与返工。
