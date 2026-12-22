# 第五阶段 · 产品负责人决策记录

> 确认时间：2026-12-22（GMT+8）｜确认人：产品负责人
> 对应 `docs/STAGE5_GAP_ANALYSIS.md` §6 阻塞项，确认后解除阻塞，进入 M1 起逐模块实施。

| 编号 | 决策问题 | 确认结论 | 对实施的影响 |
|---|---|---|---|
| **A** | 23 轮决策基准 | **以现有 3 份规范（`CONTENT_EXPERIENCE_SPEC` / `ARTICLE_AUDIO_READING_SPEC` / `CONTENT_MEDIA_STRATEGY`）+ 第五阶段指令为唯一权威基准** | 差异清单成立，立即推进；23 轮原文如后续提供再逐条复核 |
| **B** | AI 语音「按需生成」与「发布前语音检测」的逻辑关系 | **发布前预生成就绪作门禁**：发布前必须完成 TTS 生成且 `audioReading.contentHash === article.contentHash` 才允许发布；「按需生成」仅用于缓存失效 / 正文变更后的重建，不作为首次发布的依赖 | 发布门禁强校验语音就绪+版本一致；无「待生成」半成品公开可见 |
| **C** | 「一分钟同步机制」精确语义 | **发布/更新后延迟 60 秒对 H5 可见**：语音版本一致并发布后进入同步队列，延迟 60 秒才将 `sync_status` 置为 `synced` 并对公开接口可见 | 同步队列 + 60s 延迟；公开列表/详情过滤 `status='published' AND sync_status='synced'` |
| **D** | TTS 服务 | **占位 TTS 可替换适配层**：先用零成本 `mockAdapter` 跑通全链路与验收，真实 TTS 作为可替换实现，不引入未授权第三方成本 | `tts/adapter.ts` + `mockAdapter.ts`；无密钥环境可验收 |
| **E** | 数据库选型 | **本地 SQLite 文件库**：采用 Node v22 内置 `node:sqlite`（`DatabaseSync`），零外部依赖，H5 与后台共用同一持久化库 | `data/db.ts` 实现真实持久化，重启不丢失；`meta.source` 如实标注 |

## 交付顺序（硬约束，再次确认）
先完成 H5 演示台 + Web 管理后台（统一后端、数据库、内容 API），微信小程序后续适配，不颠倒。

## 相关文档
- `docs/PRD.md` §5 已按 B/C 固化语音生成、版本一致与同步逻辑
- `docs/TECH_ARCHITECTURE.md` §3 已按 D/E 固化 TTS 适配层与 SQLite
- `docs/DATABASE_DESIGN.md` §1 已按 E 固化 SQLite 选型
- `docs/DEV_TASK_LIST.md` M1–M9 解除阻塞，按顺序实施
