# 架构说明（第一阶段）

> 状态：工程骨架方案，低风险可逆技术选型已自主决策并记录；正式品牌视觉定稿待产品负责人拍板（见决策 Issue）。

## 一、目录结构（npm workspaces monorepo）

```
Global-Knowledge-App/
├── packages/shared/     # 唯一事实来源：类型、API 契约、设计 token、显式 mock 数据
├── apps/h5/             # H5 本地演示站（Vue 3 + Vite + TS）端口 5173
├── apps/admin/          # Web 管理后台（Vue 3 + Vite + TS）端口 5174
├── apps/miniprogram/    # 微信小程序工程骨架（原生小程序，可导入微信开发者工具）
├── apps/server/         # 服务端（Node + Express + TS）端口 3001
├── docs/                # 产品基线与阶段交付文档
└── .github/workflows/   # CI：安装 / lint / 类型检查 / 测试 / 构建
```

## 二、选型理由

| 决策 | 选择 | 理由 |
|---|---|---|
| 仓库形态 | npm workspaces monorepo | 四端共享一套类型/契约/token，避免各端自定义漂移；Node 原生支持，无额外工具依赖 |
| H5 与后台 | Vue 3 + Vite + TS | 与产品技术要求一致，热更新快、生态成熟；二者复用 `@gka/shared` 的类型与 token |
| 服务端 | Node + Express + TS | 轻量、与前端同语言，便于共享契约；第一阶段 `DATA_SOURCE=mock` 提供可验证 API |
| 微信小程序 | 原生小程序骨架 | 先建立可编译工程与 API 对接层，避免过早绑定跨端框架；后续可按需迁移 uni-app（参考技术调研结论） |
| 数据层 | 契约先行 + mock 边界 | 所有端通过 `API_PATHS` 与 `ApiResponse<T>` 交互，mock 数据在 `meta.source` 显式标注 |

## 三、共享契约与边界

- **类型**：`packages/shared/src/types.ts` —— `Article`、`SectionMeta`、`AuthUser`、`ApiResponse<T>`。
- **API 路径**：`packages/shared/src/contracts.ts` —— 健康检查、板块、文章、登录、后台概览。
- **设计 token**：`packages/shared/src/tokens.ts` —— 中性占位，**非正式视觉规范**。
- **H5 / 后台代理**：Vite dev server 将 `/api` 代理到 `http://localhost:3001`，实现前后端联调与热更新。
- **小程序**：`apps/miniprogram/utils/api.js` 按同一套路径对接服务端，baseURL 在配置中切换。

## 四、端口与本地启动

| 服务 | 端口 | 启动命令 |
|---|---|---|
| 服务端 | 3001 | `npm run dev:server` |
| H5 | 5173 | `npm run dev:h5` |
| 管理后台 | 5174 | `npm run dev:admin` |

访问地址：`http://localhost:5173`（H5）、`http://localhost:5174`（后台）、`http://localhost:3001/api/health`（健康检查）。

## 五、拍板边界（Blocked）

- **正式品牌视觉定稿**：已从三套探索方案（A 国际先锋风 / B 艺术编辑风 / C 年轻创意风）整理 A/B/C 利弊与推荐，记录在决策 Issue，等待产品负责人拍板；在此之前 H5 使用中性占位 token。
- 其余产品定位、收费权益、隐私与数据政策等均未在骨架阶段擅自发明。
