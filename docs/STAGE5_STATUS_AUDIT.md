# 第五阶段 · 现状审计报告

> 审计时间：2026-12-22（GMT+8）｜审计对象：`lhkc6604-del/Global-Knowledge-App`
> 审计原则：只陈述经仓库文件、API 实测与命令验证的事实；不把推测、mock 或规划写成已实现。
> 数据来源标注：以下「已完成」均基于代码实读与本地实测，非口头宣称。

## 1. 决策来源盘点（关键结论）

| 来源 | 是否存在 | 说明 |
|---|---|---|
| `docs/CONTENT_EXPERIENCE_SPEC.md`（三层内容体验） | ✅ | commit `966e3d0`，已确认，唯一执行基准 |
| `docs/ARTICLE_AUDIO_READING_SPEC.md`（AI 语音朗读） | ✅ | commit `aebe801` / `99717f8`，产品讨论已确认方案，**曾注明未授权立即开发；本次第五阶段指令已下达开发落地** |
| `docs/CONTENT_MEDIA_STRATEGY.md`（内容媒介策略） | ✅ | commit `939e22a`，产品负责人已确认：普通图文 XOR 动态图文、全文章 AI 朗读、信息图表为正文组件、第一阶段不做短视频 |
| `docs/PRODUCT_BRIEF.md`、`AGENTS.md`、`README.md` | ✅ | 基线、执行规范、运行说明 |
| Issue #1 / #2 / #4 及全部评论 | ✅ | 阶段一至三任务与决策记录（共 6 个 Issue，均 open） |
| GitHub Wiki / Discussions | ❌ | Wiki 404，Discussions 数量 0 |
| **「第四阶段 23 轮产品决策」逐条清单原文** | ❌ **未找到** | 仓库、Issue、Wiki、Discussions、工作区记忆与历史会话中均无 23 轮逐条记录 |

> ⚠️ **阻塞项 A（必须产品负责人确认）**：第五阶段要求「对照第四阶段 23 轮最终产品决策建立差异清单」，但 23 轮决策的权威原文未落盘于任何可访问来源。本报告的差异清单严格以**仓库已确认的 3 份规范文档 + 本次第五阶段指令中明确写出的规则**为基准建立，不臆造 23 轮条目。请产品负责人提供 23 轮决策清单原文，或确认「以现有 3 份规范 + 本次指令为唯一权威基准」。

## 2. 分支与 PR 现状

```
origin/main                     : 939e22a  仅 4 份文档（无代码）
origin/feat/stage1-scaffold     : 99738ad  PR #3（open，base main）
origin/feat/stage2-publish-loop : 8be8ce8  PR #5（open，base stage1）
origin/feat/stage3-content-experience : f595bbc  PR #6（open，base stage2）
```

**关键事实**：全部代码目前只在链式 feature 分支上，`main` 主干只有文档；PR #3 / #5 / #6 均未合并。第五阶段新分支 `feat/stage5-integration` 已从 `feat/stage3-content-experience` 切出并合并了 `origin/main` 的规范文档（合并干净，无冲突）。

## 3. 各交付面实际完成情况

### 3.1 后端与 API（`@gka/server`，Express + TS，端口 3001）

| 能力 | 状态 | 证据 |
|---|---|---|
| 健康检查 `/api/health` | ✅ | `version=0.3.0`、`dataSource=mock` |
| 板块 `/api/sections` | ✅ | 四大板块 |
| 公开文章列表/详情（仅已发布） | ✅ | store 层强制 `status==='published'`，草稿/待审核/已退回不泄漏 |
| 筛选/搜索/分页/排序 | ✅ | `section/status/q/featured/today/page/pageSize/sort` |
| 管理端 CRUD + 发布状态机 | ✅ | `draft→pending_review→published/rejected`，`published→draft`，`PUBLISH_TRANSITIONS` 强校验 |
| 权限分离（editor/admin） | ✅（模拟鉴权） | `x-demo-role`/`x-demo-user`，`requireActor` |
| 操作审计日志 | ✅ | create/update/submit/approve/reject/withdraw 全记录 |
| 背景音乐授权门禁 | ✅ | `approve` 时 `assertAudioPublishable`，未授权 `422 AUDIO_LICENSE_REQUIRED` |
| 相关推荐接口 | ✅ 已移除 | `/api/articles/:id/related` 返回 404 |
| **真实数据库持久化** | ❌ | 进程内内存 mock（`store.ts` 用 `clone(MOCK_ARTICLES)`），重启即重置 |
| **AI 语音朗读资源/状态 API** | ❌ | 无 TTS 生成、无音频版本、无段落时间轴、无发布前语音检测接口 |
| **正文与语音版本一致性校验** | ❌ | 无内容哈希、无版本绑定 |
| **一分钟同步机制** | ❌ | 无定时/延迟同步、无发布缓存层 |
| **信息图表内容块** | ❌ | `bodyBlocks` 无图表类型（无地图/时间轴/流程图/数据图表组件） |
| **展示形式单选（普通图文 XOR 动态图文）** | ❌ | 模型未区分展示形式，动态页与阅读页并存为两条独立路由 |

### 3.2 数据库

| 项 | 状态 | 说明 |
|---|---|---|
| 数据库选型与落盘 | ❌ | 无 SQLite / MySQL / 文件持久化；仅内存数组 |
| 表/集合设计 | ❌ | 无 schema、无迁移、无索引、无外键 |
| 数据模型（共享类型） | ✅（部分） | `@gka/shared` 定义 `Article`、`PreviewSegment`、`BackgroundAudio`、`BodyBlock`、`ArticleSourceRef`、`AuditLog`，但缺语音/版本/展示形式字段 |

### 3.3 H5 演示台（`@gka/h5`，Vue3 + Vite + TS，端口 5173）

| 能力 | 状态 | 证据 |
|---|---|---|
| 底部四导航（首页/发现/知识库/我的） | ✅ | `App.vue` |
| 五大板块入口 + 首页精选 + 今日值得了解 | ✅ | `HomeView.vue`，日期已动态化 `MM.DD` |
| 固定卡片（静态预览） | ✅ | `ArticleCard.vue`，不动/不发声 |
| 动态展示页 `/dynamic/:id` | ✅ | `DynamicView.vue`，分段上移/暂停继续/手动接管/音乐开关与降级/减少动态效果/阅读全文 |
| 完整阅读页 `/article/:id` | ✅ | `ArticleView.vue`，7 类 bodyBlocks + 来源 + 文章结束，底部仅收藏/分享 |
| 收藏持久化 | ✅（本机） | `localStorage`，知识库按已发布过滤；**未跨设备同步** |
| 分享 | ✅（降级） | `navigator.share` → 复制链接 → 提示 |
| 图片加载失败降级 | ✅ | `@error` 占位提示（本轮已补齐） |
| 热更新 / 修改自动刷新 | ✅ | Vite dev server HMR |
| **AI 语音朗读 + 悬浮/迷你播放器** | ❌ | 无「听文章」入口、无底部固定播放器、无倍速/进度/段落高亮 |
| **信息图表渲染** | ❌ | 无图表组件 |
| **普通图文 / 动态图文二选一路由** | ❌ | 点击卡片固定进入 `/dynamic/:id`，普通图文文章无直达 `/article/:id` 路径 |

### 3.4 Web 管理后台（`@gka/admin`，Vue3 + Vite + TS，端口 5174）

| 能力 | 状态 | 证据 |
|---|---|---|
| 登录与权限守卫 | ✅（模拟） | `LoginView.vue`、`stores/auth.ts` |
| 仪表盘 / 内容列表 / 审计页 | ✅ | `DashboardView`、`ContentView`、`AuditView` |
| 六分区文章编辑器 | ✅ | `ArticleEditorView.vue`：基本信息/卡片摘要/动态预览段落/背景音乐及授权/结构化正文块/信息来源 |
| 发布工作流 + 退回原因 | ✅ | 提交审核/通过发布/退回/撤回 |
| 音频授权前端校验 | ✅ | 提交前提示 + 服务端 422 门禁 |
| **展示形式单选（普通/动态二选一）** | ❌ | 无单选字段 |
| **AI 语音朗读配置与状态** | ❌ | 无 TTS 生成状态、音频版本、试听、段落定位、错误状态 |
| **正文变更→语音版本一致→同步 展示** | ❌ | 无 |
| **信息图表编辑器组件** | ❌ | 无 |

### 3.5 微信小程序（`@gka/miniprogram`，原生）

| 能力 | 状态 | 说明 |
|---|---|---|
| 三层结构与规则同步 | ✅（代码层） | 与 H5 同构，含动态页/阅读页/收藏/音频生命周期 |
| JSON/JS 语法校验 | ✅ | `node --check` 通过 |
| 微信开发者工具 / 真机编译 | ❌ | 需 AppID 与开发者工具环境，未验证 |
| **语音朗读与微信后台继续播放** | ❌ | 未实现 |

> 交付顺序约束：本次第五阶段明确「先完成 H5 与后台，微信小程序后续适配」。小程序本轮不改动。

### 3.6 共享契约、CI、测试与文档

| 项 | 状态 | 证据 |
|---|---|---|
| `@gka/shared` 统一类型/契约/token/mock | ✅ | 4 包 typecheck 全绿 |
| GitHub Actions `verify` | ✅ | 安装→构建契约→类型检查→全量构建→测试 |
| 自动化测试 | ✅ | 18/18（shared 8 + server 10） |
| 真实截图与连续录屏 | ✅ | `docs/screenshots/`，含 `content-experience-flow.gif` |
| 正式 PRD / 技术架构 / 数据库设计 / API 规范 / 开发任务清单 | ❌ | 本轮补齐（见同目录配套文档） |

## 4. 实测复核（本轮执行）

| 命令 | 结果 |
|---|---|
| `git fetch origin` + 分支合并 | `feat/stage5-integration` 合并 `origin/main` 文档干净 |
| `npm run typecheck` | 通过（4 包全绿） |
| `npm run lint` | 通过 |
| `npm run test` | 18/18 通过 |
| `npm run build` | 通过 |
| `GET /api/health` | 200 `version=0.3.0` `dataSource=mock` |
| `GET /api/articles/demo-001` | 200，含 `previewSegments`/`bodyBlocks`/`sources`/`backgroundAudio`，无 `author` |
| `GET /api/articles/demo-001/related` | 404 |

## 5. 审计结论

阶段一至三已交付**可运行的三层内容体验 + 内容发布闭环 + 全端骨架**，但它们是「以动态图文为主、无 AI 语音、无真实数据库」的中间态。第五阶段要求的**统一数据库、普通图文/动态图文二选一、全文章 AI 语音朗读、悬浮播放器、语音按需生成与发布前检测、正文与语音版本一致 + 一分钟同步、信息图表组件**，均尚未落地，需要按差异清单分模块实施。

实施前必须先解决**阻塞项 A（23 轮决策原文缺失）**与「差异清单」中列出的需拍板问题，避免基于猜测改动已确认规则。
