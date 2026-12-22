# 第五阶段 · 模块测试报告 M5：发布门禁增强

> 测试日期：2026-12-22（GMT+8）｜依赖：M3、M4、决策 B｜结论：**通过**

## 1. 模块范围
- `apps/server/src/validation.ts`：新增错误码 `PUBLISH_GATE_FAILED`、`VOICE_NOT_READY`、`TTS_UNAVAILABLE`；新增 `assertPublishable()`，在 `approve` 时强校验：
  1. 展示形式合法且对应内容完整（普通图文正文 / 动态图文预览）；
  2. AI 语音 `status === 'ready'` 且 `audioReading.contentHash === article.contentHash`（版本一致）；
  3. 背景音乐授权与来源完整（沿用阶段三 `audioPublishError`）；
  4. 信息图表块含来源说明与朗读替代描述。
- `apps/server/src/app.ts`：公开 `/api/articles/:id/audio` 仅返回已发布且已同步文章的语音资源。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run test -w @gka/server` | **19/19 通过** |
| `stage5-e2e-manual.mjs` | **ALL_STAGE5_E2E_CHECKS_PASSED** |

### 关键断言
- `M4/M5：语音未就绪不得发布；生成后版本一致方可发布` — 通过。
- `M5：公开朗读接口仅返回已发布且已同步文章的语音资源` — 通过。
- `【关键】未授权背景音乐不得发布（SPEC 第3节/第7节）` — 回归通过（先生成语音隔离门禁后单独校验音频授权，返回 `AUDIO_LICENSE_REQUIRED`）。
- E2E：`gate: publish blocked before voice ready (PUBLISH_GATE_FAILED)` — 通过；门禁失败列出未通过项。

## 3. 决策落实
- 决策 B：发布前预生成就绪作门禁，杜绝「待生成」半成品公开可见；无「待生成」状态流入公开接口。

## 4. 结论
M5 发布门禁增强完成，任一门禁不满足均无法发布，既有音频授权门禁不回归，可进入 M6/M7。
