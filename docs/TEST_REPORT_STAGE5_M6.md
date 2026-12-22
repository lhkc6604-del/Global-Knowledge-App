# 第五阶段 · 模块测试报告 M6：一分钟同步机制与同步状态

> 测试日期：2026-12-22（GMT+8）｜依赖：M4、决策 C｜结论：**通过**

## 1. 模块范围
- `apps/server/src/data/store.ts`：
  - `transition()` 发布时置 `syncStatus='pending'`、`syncAt=now+syncDelayMs`（默认 60000 ms）。
  - `syncTick()`：到期且语音与正文版本一致的 pending 文章置 `synced`。
  - `runSync()`：版本不一致返回 `409 VOICE_NOT_READY`，禁止同步。
  - `listPublic()` / `getPublicById()`：仅返回 `status='published' AND sync_status='synced'`。
- `apps/server/src/index.ts`：启动 5 秒间隔同步定时器，日志输出可见文章数。
- `apps/server/src/app.ts`：新增 `/api/admin/articles/:id/sync`、`/sync/run` 与同步状态接口；后台编辑器显示同步状态与预计可见时间。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run test -w @gka/server` | **19/19 通过** |
| `stage5-e2e-manual.mjs`（`SYNC_DELAY_MS=1500`，定时器 5s tick） | **ALL_STAGE5_E2E_CHECKS_PASSED** |

### 关键断言
- `M6：一分钟同步——发布后 pending 不可见，延迟到期后 synced 可见` — 通过。
- `M6：语音与正文版本不一致时禁止同步` — 通过。
- E2E：`approve: published, syncStatus=pending (60s delay)` → `sync: not visible before delay (404)` → `sync: visible after delay via sync tick (200), syncStatus=synced` → `h5: published article appears in public list` — 全链路通过。

## 3. 决策落实
- 决策 C：发布/更新后延迟 60 秒对 H5 可见；先保证语音版本一致，再入队同步；状态可查、可审计。
- 测试中以 `SYNC_DELAY_MS=1500` 加速验证，生产默认 `60000` 不变。

## 4. 结论
M6 一分钟同步机制完成，版本不一致不会同步、到期后公开可见、状态可查，可进入 M7/M8。
