# 开发进度与运行说明

> 对应 Issue #1（阶段一骨架）与 Issue #4（阶段二内容发布闭环）。视觉按 Issue #2 产品负责人评论**暂定 B「艺术编辑风」探索版**，非最终品牌视觉定稿，tokens 保持可配置。

## 一、本地启动

环境要求：Node.js >= 20，npm。

```bash
npm install
cp .env.example .env          # 可选，默认使用 mock 数据源
npm run build -w @gka/shared  # 先构建共享契约

# 三个终端分别启动（或按需启动）
npm run dev:server            # 服务端  http://127.0.0.1:3001
npm run dev:h5                # H5 演示站 http://127.0.0.1:5173
npm run dev:admin             # 管理后台 http://127.0.0.1:5174
```

- 热更新：H5 与后台为 Vite dev server，改源码自动刷新；服务端 `tsx watch` 自动重启。
- 代理：H5 / 后台的 `/api` 代理到 `127.0.0.1:3001`，前后端真实联调。
- 演示账号：`admin / change-me`（管理员，含审核/发布/撤回权限）、`editor / change-me`（编辑，含采编/提交审核权限）。仅为本地模拟鉴权，见 `.env.example`，非真实凭据。
- 模拟数据：所有内容条目标题带「【示例】」、`sourceInfo.name` 为「模拟数据源」、响应 `meta.source=mock`，**不得视为真实资讯**。

## 二、检查命令与实测结果（阶段二）

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 通过（shared / h5 / admin / server 四包全绿） |
| `npm run test` | 通过（shared 4 项 + server 8 项，共 12 项；含端到端流程与「草稿/待审核不泄漏」断言） |
| `npm run build` | 通过（四包构建成功；H5 js 114.18 kB / 后台 js 121.84 kB） |
| `GET /api/health` | 200，`version=0.2.0`，`dataSource=mock` |
| `GET /api/articles` | 200，分页结构 `{items,total,page,pageSize,totalPages}`，仅返回已发布内容 |
| `H5 http://127.0.0.1:5173` | 200，截图见 `docs/screenshots/h5-*.png` |
| `后台 http://127.0.0.1:5174` | 200，截图见 `docs/screenshots/admin-*.png` |
| `/api` 代理（H5 / 后台） | 均返回服务端真实 JSON |

### 截图证据（真实无头浏览器渲染）
- H5：`h5-home.png`（首页）、`h5-section.png`（板块列表）、`h5-article.png`（文章详情，含来源与版权说明、收藏按钮）、`h5-library.png`（知识库）
- 后台：`admin-login.png`（登录）、`admin-content.png`（文章管理列表）、`admin-editor.png`（新建/编辑表单）、`admin-audit.png`（操作审计）

## 三、进度矩阵

| 交付面 | 状态 | 说明 |
|---|---|---|
| A 架构与共享契约 | ✅ 完成 | npm workspaces monorepo；`@gka/shared` 统一类型、API 契约、可配置 token、mock 数据；`ARCHITECTURE.md` |
| B H5 演示站 | ✅ 闭环可用 | 首页精选/板块/今日速览读已发布 API；板块列表、详情（正文/来源/版权/相关）、服务端搜索、localStorage 收藏持久化、知识库空/加载/错误态；四导航不变、无 AI 入口 |
| C 管理后台 | ✅ 闭环可用 | 文章列表（筛选/分页/状态）、新建/编辑表单（含信息源元数据）、状态流转与确认反馈、退回原因录入、操作审计页；角色权限矩阵（editor 采编 / admin 审核发布） |
| D 微信小程序 | ⏸ 骨架 | 四 tab 骨架与 API 对接层；尚未同步阶段二发布闭环字段，见已知限制 |
| E 服务端/API | ✅ 闭环可用 | Express+TS；公开 API 仅已发布；管理端 CRUD/提交审核/通过/退回/撤回/审计；统一校验与错误格式、分页/筛选/排序 |
| F CI/测试/文档 | ✅ 完成 | GitHub Actions CI 覆盖安装/构建/类型检查/测试/构建；本文档与截图证据 |

## 四、内容发布闭环说明（Issue #4）

**状态机**：`draft` → `pending_review` → `published` / `rejected`；`published` → `draft`（撤回）；`rejected` 编辑后可重新提交。合法流转由 `PUBLISH_TRANSITIONS` 强校验。

**权限**：`editor` 可创建/编辑/提交审核；`admin` 额外可审核通过并发布、退回、撤回。鉴权为模拟请求头 `x-demo-role` / `x-demo-user`（接入真实鉴权后替换）。

**防泄漏**：公开接口 `/api/articles`、`/api/articles/:id`、`/api/articles/:id/related` 在函数层强制过滤 `status === 'published'`，并通过集成测试断言草稿/待审核/已退回内容不会出现在列表、搜索、详情中。

**审计**：create/update/submit/approve/reject/withdraw 均记录操作者、角色、时间、动作、文章与说明（退回原因），当前为 mock 内存实现，服务重启后重置。

**收藏持久化**：H5 使用 localStorage 保存收藏文章 ID，仅本机有效、尚未跨设备同步（已在界面明确标注）；知识库展示时按服务端「已发布」列表过滤，被撤回的文章不会展示。

## 五、验收标准逐条对照（Issue #4）

- [x] 后台可创建、编辑、提交审核、发布、撤回文章
- [x] H5 只展示已发布内容
- [x] H5 首页、板块、详情、搜索可真实走 API
- [x] 收藏可持久化并在知识库查看
- [x] 有端到端测试及自动化检查结果（server 8 项含 E2E；草稿/待审核不泄漏断言）
- [x] H5 与后台截图和运行说明齐全
- [x] PR 已创建，已知限制如实记录

## 六、Blocked / 待产品拍板

- **正式品牌视觉定稿**：Issue #2 已确认暂定 B 为探索基准，非最终定稿；配色/字体/Logo 保持 token 可配置，等待正式定稿。
- **正式内容源与数据政策**：全部为显式标注的模拟数据；真实海外信息源、版权合规、隐私与数据保留政策待产品确认。
- **收费与会员权益、正式权限边界、跨设备收藏同步**：未在骨架/闭环阶段擅自发明。

## 七、已知限制与技术债

- 数据与审计日志为进程内 mock 内存实现，服务重启后恢复到初始示例数据；接入真实数据库时替换 `apps/server/src/data/store.ts`。
- 管理后台为模拟鉴权（sessionStorage + 请求头），未接入真实用户体系与密码加密。
- 小程序骨架尚未同步阶段二的文章状态/信息源字段与完整发布闭环（仅保留阶段一 API 对接层）。
- 首页「今日值得了解」日期为静态占位（12.22），待接入真实日期调度。
- 尚未做无障碍自动化审计与真机测试；触控尺寸与对比度已按 B 探索版基线设置。
