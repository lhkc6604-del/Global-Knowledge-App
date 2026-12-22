# 第五阶段 · 模块测试报告 M4：语音适配层、生成状态机与版本一致

> 测试日期：2026-12-22（GMT+8）｜依赖：M1、M2、决策 B/D｜结论：**通过**

## 1. 模块范围
- `apps/server/src/services/tts/adapter.ts`：`TtsAdapter` 接口与 `extractReadableText()`（图表块取 `altText`）。
- `apps/server/src/services/tts/mockAdapter.ts`：零成本占位 TTS，明确标注 `isPlaceholder: true`，不调用外部服务、不伪造真实语音文件，返回分段定位与时间轴。
- `apps/server/src/data/store.ts`：
  - `generateVoice()`：按当前正文生成 `AudioReading`，绑定 `contentHash`、版本号、分段。
  - `applyContentChange()`：正文变更重算 `contentHash`，旧语音置 `stale`，同步置 `blocked`。
  - `voice/retry` 支持失败/失效后重建。
- `apps/admin/src/views/ArticleEditorView.vue`：`generateVoice()` 先保存最新正文再生成语音；语音分区展示状态/版本/哈希/一致性/同步状态与分段预览。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck` / `npm run build` | 全绿 |
| `npm run test -w @gka/server` | **19/19 通过** |
| `stage5-e2e-manual.mjs`（真实 SQLite） | **ALL_STAGE5_E2E_CHECKS_PASSED** |

### 关键断言
- `M4/M5：语音未就绪不得发布；生成后版本一致方可发布` — 通过。
- `M4/M7：正文修改后旧语音失效，须重新生成并校验一致` — 通过。
- E2E：`voice: ready, segments=1, hash=...`；`version: body edit → voice stale`；`version: regenerated voice hash matches new body` — 全部通过。

## 3. 决策落实
- 决策 B：发布前预生成就绪作门禁，「按需生成」仅用于缓存失效/正文变更后重建。
- 决策 D：占位 TTS 可替换适配层，`meta` 与界面均如实说明占位定位，无未授权第三方成本。
- 版本一致性：`audioReading.contentHash === article.contentHash` 由 `isVoiceConsistent()` 统一判定。

## 4. 结论
M4 语音生成状态机与版本一致校验完成，无密钥环境可跑通全链路，可进入 M5/M6。
