# 第五阶段 · 模块测试报告 M2：统一数据库与数据访问层

> 测试日期：2026-12-22（GMT+8）｜依赖：M1、决策 E（本地 SQLite）｜结论：**通过**

## 1. 模块范围
- `apps/server/src/data/db.ts`：基于 Node v22 内置 `node:sqlite` `DatabaseSync`，零外部依赖；建表 `articles`、`audit_logs` 与索引；首次启动以 `MOCK_ARTICLES` 种子初始化。
- `apps/server/src/data/store.ts`：重写为持久化后端注入，对外 `Store` 接口不变；支持 `createStore()`（内存 mock）与 `createSqliteStore()`（SQLite）；`DATA_SOURCE=mock|real` 切换。
- `apps/server/src/config.ts` / `.env.example`：新增 `SQLITE_PATH`、`SYNC_DELAY_MS`。
- `apps/server/src/app.ts`：按 `DATA_SOURCE` 选择 store；`meta.source` 如实标注 `mock` / `real`。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck -w @gka/server` | 通过 |
| `npm run test -w @gka/server` | **19/19 通过** |
| `DATA_SOURCE=real SYNC_DELAY_MS=1500 PORT=3099 node apps/server/dist/index.js` + `node apps/server/tests/stage5-e2e-manual.mjs` | **ALL_STAGE5_E2E_CHECKS_PASSED** |

### 关键断言
- `M2：SQLite 持久化——重启后数据不丢失` — 通过（同一 SQLite 文件两次 `createSqliteStore` 后数据仍在）。
- `health: dataSource=real` — 通过，元数据如实标注真实数据源。
- `admin: syncStatus + syncAt persisted in SQLite` — 通过，状态字段落盘。
- 公开接口仍强制过滤 `status='published' AND sync_status='synced'`，草稿/待审核/待同步内容绝不出现在公开 API（阶段二既有断言回归通过）。

## 2.1 缺陷修复（验收中发现）
- 首次以 `DATA_SOURCE=real` 且默认 `SQLITE_PATH=./data/gka.sqlite` 启动时，`data/` 目录不存在导致 `DatabaseSync` 报 `ERR_SQLITE_ERROR: unable to open database file`。
- 修复：`openDatabase()` 在打开前对非 `:memory:` 路径执行 `mkdirSync(dirname(filePath), { recursive: true })`。
- 复验：重启独立 3099 服务后 `meta.source=real`，数据库文件实际落盘 `data/gka-e2e-check.sqlite`，E2E 12 项全绿。

## 3. 一致性
- H5 演示台（5173）与 Web 后台（5174）通过代理共享同一服务端与数据库及内容 API，无双写。
- 未引入任何外部数据库服务或成本。

## 4. 结论
M2 统一持久化层完成，重启不丢失、公开过滤不回归，可进入 M3/M4。
