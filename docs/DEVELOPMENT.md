# 第一阶段开发进度与运行说明

> 对应 Issue #1 · 状态：骨架完成，可本地运行与热更新；正式视觉定稿等事项见决策 Issue（Blocked）。

## 一、本地启动

环境要求：Node.js >= 20，npm。

```bash
npm install
cp .env.example .env          # 可选，默认使用 mock 数据源

# 三个终端分别启动（或按需启动）
npm run dev:server            # 服务端  http://127.0.0.1:3001
npm run dev:h5                # H5 演示站 http://127.0.0.1:5173
npm run dev:admin             # 管理后台 http://127.0.0.1:5174
```

- 热更新：H5 与后台均为 Vite dev server，修改源码自动刷新；服务端 `tsx watch` 自动重启。
- 代理：H5 / 后台的 `/api` 请求代理到 `127.0.0.1:3001`，实现前后端真实联调。
- 演示账号：`admin / change-me`（仅本地 mock 鉴权，见 `.env.example`，非真实凭据）。
- 模拟数据：所有内容条目标题带「【示例】」、`source` 为「模拟数据源」，响应 `meta.source=mock`，**不得视为真实资讯**。

## 二、检查命令与实测结果

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 通过（shared / h5 / admin / server 四包全绿） |
| `npm run test` | 通过（shared 2 项 + server 4 项，共 6 项） |
| `npm run build` | 通过（四包构建成功，H5 js 108.37 kB / 后台 js 104.51 kB） |
| `GET /api/health` | HTTP 200，`status=ok`，`dataSource=mock` |
| `GET /api/articles` | HTTP 200，4 条模拟文章，`meta.source=mock` |
| `H5 http://127.0.0.1:5173` | HTTP 200，首页截图见 `docs/screenshots/h5-home.png` |
| `后台 http://127.0.0.1:5174` | HTTP 200，登录页截图见 `docs/screenshots/admin-login.png` |
| `/api` 代理（H5 / 后台） | 均返回服务端真实 JSON |

## 三、进度矩阵

| 交付面 | 状态 | 说明 |
|---|---|---|
| A 架构与共享契约 | ✅ 完成 | npm workspaces monorepo；`@gka/shared` 统一类型、API 契约、设计 token、mock 数据；`ARCHITECTURE.md` |
| B H5 演示站 | ✅ 骨架可运行 | 首页 5 项核心内容、四大板块列表、文章详情、搜索、知识库收藏交互、底部四导航；Vue3+Vite+TS，热更新 |
| C 管理后台 | ✅ 骨架可运行 | 登录态与角色权限矩阵（viewer/editor/admin）、导航布局、概览/内容管理/系统设置、API 接入层 |
| D 微信小程序 | ✅ 骨架可编译 | 原生小程序四 tab 页面、API 对接层、开发者工具导入说明（见 `apps/miniprogram/README.md`） |
| E 服务端/API | ✅ 可验证 | Express+TS，健康检查、板块/文章/详情/模拟登录/后台概览；mock 来源显式标注 |
| F CI/测试/文档 | ✅ 完成 | `.github/workflows/ci.yml` 覆盖安装/构建契约/类型检查/测试/构建；本文档与截图证据 |

## 四、验收标准逐条对照（Issue #1）

- [x] H5 可在本地启动并浏览，具备热更新/刷新预览
- [x] 管理后台可独立启动，与 H5 同步推进
- [x] 小程序工程可导入/编译，接入方式明确
- [x] 服务端健康检查/API 契约可验证
- [x] CI 基础检查已配置（真实运行结果待 GitHub Actions 触发）
- [x] 文档、截图、测试结果齐全
- [x] PR 已创建，未完成项与阻塞项明确

## 五、Blocked / 待产品拍板

- **正式品牌视觉定稿**：已提交决策 Issue（A 国际先锋风 / B 艺术编辑风 / C 年轻创意风，含利弊与推荐），在拍板前使用中性占位设计 token。
- **正式内容源与数据政策**：第一阶段全部为显式标注的模拟数据；真实内容接入、版权合规、隐私与数据保留政策待产品确认。
- **收费与会员权益、正式权限边界**：未在骨架阶段擅自发明。

## 六、已知限制与技术债

- 小程序骨架未做真机编译验证（需微信开发者工具与正式 AppID）；API 对接层已按共享契约实现。
- 管理后台为模拟鉴权（sessionStorage），未接入真实用户体系与操作审计。
- 知识库收藏为前端内存演示，未持久化。
