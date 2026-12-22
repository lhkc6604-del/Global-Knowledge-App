# 开发进度与运行说明

> 对应 Issue #1（阶段一骨架）、Issue #4（阶段二内容发布闭环）与 `docs/CONTENT_EXPERIENCE_SPEC.md`（阶段三唯一执行基准）。视觉按 Issue #2 产品负责人评论**暂定 B「艺术编辑风」探索版**，非最终品牌视觉定稿，tokens 保持可配置。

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

## 二、检查命令与实测结果（阶段三）

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 通过（shared / h5 / admin / server 四包全绿） |
| `npm run test` | 通过（shared 8 项 + server 10 项，共 18 项；含三层体验字段、音频授权门禁、草稿/待审核不泄漏、完整 E2E） |
| `npm run build` | 通过（四包构建成功；H5 js 121.54 kB / 后台 js 133.39 kB） |
| `GET /api/health` | 200，`version=0.3.0`，`dataSource=mock` |
| `GET /api/articles/demo-001` | 200，含 `previewSegments` / `bodyBlocks` / `sources` / `backgroundAudio`，无 `author` 字段 |
| `GET /api/articles/demo-001/related` | 404（相关推荐接口已按 SPEC 移除） |
| `H5 http://127.0.0.1:5173` | 200，截图与录屏见 `docs/screenshots/` |
| `后台 http://127.0.0.1:5174` | 200，截图见 `docs/screenshots/` |

### 截图与录屏证据（真实无头浏览器渲染）
- **连续录屏**：`content-experience-flow.gif`（固定卡片列表 → 点击进入动态展示 → 暂停/继续/音乐开关 → 阅读全文 → 收藏，21 帧真实采集）
- H5：`h5-home.png`（固定卡片）、`h5-dynamic.png`（动态展示页，含暂停/音乐/阅读全文控制条）、`h5-article.png`（完整阅读页，结构化正文+来源+仅收藏分享）、`h5-discover.png`、`h5-section.png`、`h5-library.png`
- 后台：`admin-login.png`、`admin-content.png`、`admin-editor.png`（六分区内容编辑器）、`admin-audit.png`

## 三、进度矩阵

| 交付面 | 状态 | 说明 |
|---|---|---|
| A 架构与共享契约 | ✅ 完成 | npm workspaces monorepo；`@gka/shared` 统一类型、API 契约、可配置 token、mock 数据；阶段三扩展三层内容模型与音频授权门禁 |
| B H5 演示站 | ✅ SPEC 三层体验 | 固定卡片（静态、封面/标题/真实摘要/板块标签）→ 动态展示页（分段上移/暂停继续/音乐开关与自动播放降级/离页停止/减少动态效果降级/阅读全文）→ 完整阅读页（结构化图文混排/来源参考资料/仅收藏分享）；无社交元素与相关推荐 |
| C 管理后台 | ✅ SPEC 编辑能力 | 六分区编辑器（卡片摘要、动态预览段落、可选音乐及授权、结构化正文块、信息来源、信息源元数据）；发布工作流、权限分离、操作审计；未授权音频不得提交/发布 |
| D 微信小程序 | ✅ 同步三层结构 | 首页/发现/板块固定卡片、动态展示页（分段动画/暂停继续/InnerAudioContext 音乐与离页停止/减少动态效果降级）、完整阅读页（结构化块/来源/仅收藏分享）、知识库收藏持久化；JSON/JS 语法校验通过 |
| E 服务端/API | ✅ 闭环 + 门禁 | Express+TS；公开 API 仅已发布；新增结构性校验与音频授权门禁（`AUDIO_LICENSE_REQUIRED`）；移除相关推荐接口 |
| F CI/测试/文档 | ✅ 完成 | GitHub Actions CI；本文档、截图与连续录屏证据 |

## 四、内容体验三层结构（SPEC 唯一执行基准）

依据 `docs/CONTENT_EXPERIENCE_SPEC.md`，覆盖此前 Issue 评论中冲突的零散表述：

| 层 | 路由 / 页面 | 关键规则 |
|---|---|---|
| **A 固定卡片** | 首页 `/`、发现 `/discover`、板块 `/section/:key`、搜索 `/search`、知识库收藏 | 静态预览，不滚动、不切换、不发声；含封面/标题/真实正文节选/板块标签；点击卡片主体进入动态页 |
| **B 动态展示** | `/dynamic/:id`（H5 沉浸态隐藏底部导航；小程序 `pages/dynamic`） | 点击卡片后才启动；`previewSegments` 分段依次平滑呈现、节奏可读、结束停留不循环；暂停/继续、手动滚动接管；可选音乐有开关与状态、自动播放受限时首次交互启动、离页/切后台停止、单实例不叠加、加载失败不影响文字；尊重 `prefers-reduced-motion`；明确「阅读全文」入口 |
| **C 完整阅读** | `/article/:id`（小程序 `pages/article`） | 封面（可选）→ 标题 → 导读 → `bodyBlocks` 结构化正文（段落/标题/图片/重点卡片/引用/数据案例/来源引用）→ 信息来源与参考资料 → 文章结束；不自动滚动、不自动播放音乐；无相关推荐/猜你喜欢/延伸阅读；底部仅「收藏」「分享」 |

**明确禁止且已落实**：卡片列表自动播放、动态滚动放在卡片上、相关推荐/作者/关注/点赞/评论/粉丝等社交体系、未经授权背景音乐、不可读高速跑马灯。

**数据模型**（`packages/shared/src/types.ts`）：`previewSegments`、`backgroundAudio`（含 `source`/`license`/`authorized`）、`bodyBlocks`（7 类块）、`sources`、`audioPublishError()` 前后端共用授权门禁。

**音频授权门禁**：服务端 `assertAudioPublishable()` 在 `approve` 发布时强校验，未授权/无来源/无许可音频返回 `422 AUDIO_LICENSE_REQUIRED`；后台提交审核前亦给出前端校验提示。

## 五、内容发布闭环说明（Issue #4）

**状态机**：`draft` → `pending_review` → `published` / `rejected`；`published` → `draft`（撤回）；`rejected` 编辑后可重新提交。合法流转由 `PUBLISH_TRANSITIONS` 强校验。

**权限**：`editor` 可创建/编辑/提交审核；`admin` 额外可审核通过并发布、退回、撤回。鉴权为模拟请求头 `x-demo-role` / `x-demo-user`（接入真实鉴权后替换）。

**防泄漏**：公开接口 `/api/articles`、`/api/articles/:id` 在 store 层强制过滤 `status === 'published'`，并通过集成测试断言草稿/待审核/已退回内容不会出现在列表、搜索、详情中。

**审计**：create/update/submit/approve/reject/withdraw 均记录操作者、角色、时间、动作、文章与说明（退回原因），当前为 mock 内存实现，服务重启后重置。

**收藏持久化**：H5 使用 localStorage（小程序使用 `wx.setStorageSync`）保存收藏文章 ID，仅本机有效、尚未跨设备同步（已在界面明确标注）；知识库展示时按服务端「已发布」列表过滤，被撤回的文章不会展示。

## 六、验收标准逐条对照（SPEC 第6节）

### 固定卡片
- [x] 卡片有封面、标题、部分正文节选与板块标签
- [x] 卡片不动、不自动滚动、不发声（录屏 `content-experience-flow.gif` 与 CDP 实测）
- [x] 点击卡片进入对应单篇动态页

### 动态展示
- [x] 只有进入单篇页面才启动动态文字呈现
- [x] 文字平滑上移，节奏可读（3.6s/段，CSS 0.8s 过渡）
- [x] 可暂停/继续，用户手动滚动可接管
- [x] 可选背景音乐有开关和状态，自动播放受限时用户首次交互降级
- [x] 离开页面/切后台停止动画与音频，单实例不叠加
- [x] 尊重系统减少动态效果偏好，提供静态预览降级
- [x] 有明确「阅读全文」入口

### 完整阅读
- [x] 进入完整文章后可自由上下滑动
- [x] 正文支持图文混排、标题、重点、数据/案例、来源
- [x] 无相关推荐/猜你喜欢/延伸阅读
- [x] 底部只有收藏、分享
- [x] 无作者/关注/点赞/评论/粉丝等社交元素

### 后台与质量
- [x] 后台能配置卡片内容、动态预览段落、可选音乐及授权、完整正文和来源
- [x] H5 与小程序遵守相同产品规则
- [x] 提供固定卡片 → 动态页 → 完整阅读的实际录屏（`content-experience-flow.gif`）与截图
- [x] 测试自动播放限制、静音、暂停/继续、离页停止、媒体加载失败（逻辑与降级路径实现；真机音频受微信环境限制，见已知限制）
- [x] 非静态效果图，均为真实可运行页面

## 七、Blocked / 待产品拍板

- **正式品牌视觉定稿**：Issue #2 已确认暂定 B 为探索基准，非最终定稿；配色/字体/Logo 保持 token 可配置，等待正式定稿。
- **正式内容源与数据政策**：全部为显式标注的模拟数据；真实海外信息源、版权合规、隐私与数据保留政策待产品确认。
- **收费与会员权益、正式权限边界、跨设备收藏同步、背景音乐真实素材授权**：未在骨架/闭环阶段擅自发明。

## 八、已知限制与技术债

- 数据与审计日志为进程内 mock 内存实现，服务重启后恢复到初始示例数据；接入真实数据库时替换 `apps/server/src/data/store.ts`。
- 管理后台为模拟鉴权（sessionStorage + 请求头），未接入真实用户体系与密码加密。
- 示例文章 `demo-001` 的背景音乐为【示例】占位 URL（含来源与授权占位记录），用于演示音乐控件与「加载失败降级」；真实上线须替换为已获合法授权的音源。
- 小程序端已完成三层结构与规则实现及 JSON/JS 语法校验，但未在微信开发者工具/真机编译验证（需 AppID 与开发者工具环境）；音频采用 `InnerAudioContext` 按平台能力降级。
- 首页「今日值得了解」日期现已按设备当天动态显示（`MM.DD`，H5 与小程序同步）；但「哪些内容进入今日速览」仍由后台 `isTodayBrief` 标记驱动，尚未接入真实日期调度/定时上下线。
- 尚未做无障碍自动化审计与真机测试；触控尺寸、对比度与 `prefers-reduced-motion` 已按 B 探索版基线设置。

## 九、阶段三质量收尾（主分支评审就绪）
- 首页「今日值得了解」日期去除硬编码 `12.22`，H5（`HomeView.vue`）与小程序（`pages/index`）同步改为动态当天日期。
- 图片加载失败降级补齐：H5 完整阅读页正文图片块、动态展示页封面与分段图片，以及小程序对应页面，均增加 `@error` / `binderror` 降级占位提示，网络慢或图片失效时文字展示不受影响（SPEC 第 4/5 节异常处理）。
- 复核命令全绿：`npm run typecheck`、`npm run lint`、`npm run test`（18/18）、`npm run build`、小程序全部 JS `node --check`。
- AI 语音朗读（`docs/ARTICLE_AUDIO_READING_SPEC.md`）在阶段三未实现；**第五阶段已按产品负责人决策 B/C/D/E 落地，见下文第十节**（此条仅记录阶段三历史状态）。

## 十、第五阶段整合与开发落地（H5 + 后台，统一后端/数据库/API）

> 决策记录见 `docs/STAGE5_DECISIONS.md`；任务清单与逐模块测试报告见 `docs/DEV_TASK_LIST.md`、`docs/TEST_REPORT_STAGE5_M1.md`～`M9.md`。

### 启动方式
```bash
# 安装依赖
npm install
# 统一服务端（DATA_SOURCE=real 启用本地 SQLite，默认 mock）
DATA_SOURCE=real SQLITE_PATH=./data/gka.sqlite SYNC_DELAY_MS=60000 npm run dev:server
# H5 演示台（5173，Vite HMR 自动刷新）
npm run dev:h5
# Web 管理后台（5174，代理 /api 到 3001）
npm run dev:admin
```
- 后台演示账号：`admin / change-me`（`admin` 全部权限）、`editor / change-me`（内容编辑），模拟鉴权。
- H5 与后台共用同一服务端与 SQLite 数据库及内容 API；`meta.source` 如实标注 `mock` / `real`。

### 第五阶段已落地能力
- **展示形式互斥**：`displayMode: 'standard_article' | 'dynamic_article'` 必填二选一；普通图文进 `/article/:id`、动态图文进 `/dynamic/:id`。
- **AI 语音朗读 + 悬浮播放器**：全文章必备，标题/导读后「听文章」入口，底部悬浮迷你播放器（展开、进度、倍速、上下段、收起/关闭），正文段落同步高亮，离页自动停止；`AudioPlayerBar.vue`。
- **信息图表块**：`bodyBlocks` 内 `chart` 内容块，含类型/数据/口径/单位/时间范围/数据来源说明/朗读替代描述，非独立媒介。
- **语音与正文版本一致**：`contentHash` 规范化纯函数；正文修改重算哈希、旧语音置 `stale`、同步置 `blocked`，须重新生成并校验一致。
- **发布前语音门禁（决策 B）**：`approve` 时校验语音 `ready` 且 `contentHash` 一致，否则 `422 PUBLISH_GATE_FAILED`；「按需生成」仅用于缓存失效/正文变更后重建。
- **一分钟同步（决策 C）**：发布后 `syncStatus='pending'`，延迟 `SYNC_DELAY_MS`（默认 60000ms）经 `syncTick()` 置 `synced`；公开接口仅返回 `published && synced`。
- **占位 TTS（决策 D）**：`tts/adapter.ts` + `mockAdapter.ts` 零成本可替换适配层，明确标注占位、不产出真实音频、无未授权第三方成本。
- **本地 SQLite（决策 E）**：Node v22 内置 `node:sqlite` `DatabaseSync`，零外部依赖，服务重启不丢失。

### 验收结果
- CI `verify` 等价全量回归通过：typecheck / lint / build / test（shared 8/8、server 19/19）。
- 真实 SQLite 端到端：`apps/server/tests/stage5-e2e-manual.mjs` → `ALL_STAGE5_E2E_CHECKS_PASSED`。
- 多状态截图见 `docs/screenshots/stage5-*.png`。

### 交付顺序与后续
- 本阶段**仅完成 H5 演示台 + Web 后台**；**微信小程序适配（M10）未改动**，待 H5 与后台验收通过后单独排期。
- 已知限制更新：数据层已由进程内 mock 升级为本地 SQLite（决策 E，可选 `DATA_SOURCE=mock` 回退）；占位 TTS 待真实 TTS 授权后替换适配层实现；后台仍为模拟鉴权。

### 后台管理系统（9 菜单，与 H5 共用同一数据库/服务/API/语音资源）
- 左侧固定 9 个一级菜单：数据总览、文章管理、内容编辑器、AI语音管理、图片与图表、内容审核、发布管理、用户管理、系统设置；点击切换真实功能页，无空白菜单。
- **双编辑器**：普通图文与动态图文使用独立入口（`/content/new` 与 `/content/new-dynamic`），展示形式仍互斥；动态图文支持逐句文字动画、图片与段落关联、自动阅读时间、可选背景音乐（须授权）；编辑器可「预览用户端效果」并在保存后自动刷新本地 H5 演示台（Vite HMR）。
- **图片与图表**：图片按文章单独上传（SQLite BLOB，`/api/media/:id/file` 供 H5 与后台统一读取）；信息图表采用上传图表图片方式（`chart.imageUrl`，须填数据来源说明与朗读替代描述），与原有结构化数据 100% 兼容。
- **AI语音管理**：音色配置、按正文版本生成、朗读分段预览、质量检测（6 项）、缓存管理；占位 TTS 适配层不变。
- **审核与发布**：审核队列通过/退回；立即发布、定时发布（到期复用同一发布门禁，不绕过）、修改同步、紧急下架、回收站（恢复/彻底删除含媒体）。所有发布仍执行 60 秒同步机制。
- **用户管理**：H5 收藏/取消收藏/分享/阅读经 `POST /api/events` 上报至统一后端并落 `user_events` 表，后台实时查询统计；不含社交元素。
- **数据库扩展**：在 `articles`/`audit_logs` 基础上增 `media_assets`、`user_events`、`voice_settings`、`sections` 四表，四大板块配置可管理并同步 H5。
- 差异清单 `docs/ADMIN_GAP_ANALYSIS.md`、测试报告 `docs/TEST_REPORT_ADMIN.md`、9 菜单截图 `docs/screenshots/admin-*.png`。
