# 第五阶段 · 模块测试报告 M8：后台语音与同步面板 + 端到端联调

> 测试日期：2026-12-22（GMT+8）｜依赖：M3–M7｜结论：**通过**

## 1. 模块范围
- `apps/admin/src/views/ArticleEditorView.vue`：
  - 新增 `syncAt` 与 `syncStateFromArticle()`：加载、保存、生成语音后统一刷新 `audioReading` / `contentHash` / `syncStatus` / `syncAt`，修复保存正文后语音状态提示滞后问题。
  - 语音分区新增「预计可见时间」（pending 时按 `syncAt` 展示）与「试听 / 查看朗读分段」折叠面板（分段文本 + 时间轴，明确标注占位 TTS 不产出真实音频）。
- `apps/server/tests/stage5-e2e-manual.mjs`：扩展真实 SQLite 全链路断言，补 H5 公开列表可见、后台 `syncStatus`+`syncAt` 落盘、公开朗读接口哈希一致校验。

## 2. 端到端联调（`stage5-e2e-manual.mjs`，真实 SQLite）
```
✅ health: dataSource=real
✅ create: draft in SQLite, id=art-mxymtwfy-i
✅ gate: publish blocked before voice ready (PUBLISH_GATE_FAILED)
✅ voice: ready, segments=1, hash=35c65c92670085ed
✅ approve: published, syncStatus=pending (60s delay)
✅ sync: not visible before delay (404)
✅ sync: visible after delay via sync tick (200), syncStatus=synced
✅ admin: syncStatus + syncAt persisted in SQLite
✅ h5: published article appears in public list (displayMode=standard_article)
✅ audio: public endpoint returns ready reading with matching hash
✅ version: body edit → voice stale
✅ version: regenerated voice hash matches new body
ALL_STAGE5_E2E_CHECKS_PASSED
```

## 3. 视觉验收截图
- `stage5-admin-content.png`：后台内容管理页（登录态），文章列表与操作按钮正常。
- `stage5-admin-voice.png`：语音分区显示「状态：就绪 / 语音版本：v1 / 正文哈希：5418a3031e671f65 / 版本一致：✅ 一致 / 同步状态：已同步」与 9 段朗读分段预览，无布局错乱。
- 收藏为 H5 前端本地持久化，分享为系统/链接分享，符合内容展示规则（无社交字段）。

## 4. 结论
M8 后台语音与同步面板闭环完成，建稿→编辑→生成语音→发布→同步→H5 展示/朗读/正文修订版本一致全链路联调通过，可进入 M9 全量回归与回传。
