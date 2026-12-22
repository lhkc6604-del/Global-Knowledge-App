# 第五阶段 · 模块测试报告 M1：共享契约扩展

> 测试日期：2026-12-22（GMT+8）｜模块依赖：M0｜结论：**通过**

## 1. 模块范围
- `packages/shared/src/types.ts`：新增 `DisplayMode`、`VoiceStatus`、`SyncStatus`、`ChartType`、`AudioReadingSegment`、`AudioReading`；`Article` 增 `displayMode`、`contentHash`、`audioReading`、`syncStatus`、`syncAt`；`ArticleInput` 增必填 `displayMode`；`BodyBlock` 增 `chart` 块；`PublishAction` 增 `voice_generate`、`sync`。
- `packages/shared/src/hashing.ts`：新增 `computeContentHash()`、`articleContentHash()`、`isVoiceConsistent()`（前后端共用纯函数）。
- `packages/shared/src/contracts.ts`：新增语音与同步接口路径及 `*Pattern` 常量。
- `packages/shared/src/mock.ts`：示例文章补齐展示形式、正文哈希、语音朗读与信息图表块，并由正式正文派生朗读分段。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck -w @gka/shared` | 通过（0 error） |
| `npm run build -w @gka/shared` | 通过 |
| `npm run test -w @gka/shared` | **8/8 通过** |
| `npm run test -w @gka/server`（含 `stage5.test.mjs`） | **19/19 通过**，其中 M1 专项 3 项 |

### M1 专项断言（`apps/server/tests/stage5.test.mjs`）
1. `M1：contentHash 为稳定纯函数，正文变化则哈希变化` — 通过
2. `M1：展示形式必填且只能二选一` — 通过（非法/missing `displayMode` 被 400 拒绝）
3. `M1：信息图表块须含来源说明与朗读替代描述` — 通过（缺 `sourceNote` / `altText` 被拒绝）

## 3. 回归检查
- 阶段一至三既有测试 18 项全部保持通过，无契约破坏。
- 展示形式互斥：`standard_article` XOR `dynamic_article`；`chart` 仅作为 `bodyBlocks` 内内容块，非独立媒介。

## 4. 结论
M1 共享契约扩展完成，前后端类型与哈希函数统一，测试全绿，可进入 M2。
