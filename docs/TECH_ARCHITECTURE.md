# 第五阶段 · 技术架构文档

> 状态：架构基线；含待拍板项（数据库选型 E、TTS 服务 D、同步机制 C），见 `STAGE5_GAP_ANALYSIS.md` §6。
> 原则：不盲目重写阶段一至三代码；在现有 monorepo 上增量扩展，保持 H5/后台/服务端共享契约一致。

## 1. 总体架构

```
┌──────────────────────────────────────────────────────────────┐
│                    @gka/shared（唯一事实来源）                  │
│  类型 / API 契约 / 设计 token / contentHash 工具 / 显式 mock     │
└──────────────┬───────────────┬───────────────┬───────────────┘
               │               │               │
      ┌────────▼────────┐ ┌────▼─────┐ ┌───────▼────────┐
      │ H5 演示台 (5173) │ │ 后台(5174)│ │ 小程序(后续适配) │
      │ Vue3+Vite+TS    │ │ Vue3+Vite │ │ 原生 WX         │
      └────────┬────────┘ └────┬─────┘ └───────┬────────┘
               │  /api 代理      │  /api 代理     │  HTTPS API
               └────────┬───────┴───────────────┘
                        ▼
      ┌────────────────────────────────────────────────────────┐
      │            @gka/server（Express + TS，3001）             │
      │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
      │  │ 路由层    │ │ 校验/门禁 │ │ 业务服务  │ │ TTS 适配层 │  │
      │  │ routes   │ │validation│ │ services │ │ tts/*     │  │
      │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └─────┬─────┘  │
      │       └────────────┴────────────┴─────────────┘        │
      │  ┌───────────────────────────────────────────────────┐  │
      │  │ 数据访问层（data/store.ts → 统一数据库）             │  │
      │  │  ⛔ E：SQLite 本地文件库（建议） / 指定外部库          │  │
      │  └───────────────────────────────────────────────────┘  │
      └────────────────────────────────────────────────────────┘
                        │
      ┌─────────────────▼──────────────────┐
      │ 语音生成/同步队列（进程内 or 定时）   │
      │  contentHash 一致校验 → 一分钟同步    │
      └────────────────────────────────────┘
```

**统一性保证**：H5 与后台共用同一个 `@gka/server` 实例与同一数据库，不存在各自独立的数据源。公开接口（H5）强制过滤 `status='published'`；管理接口（后台）经 `x-demo-role`/`x-demo-user` 鉴权与审计。

## 2. 目录与模块划分（增量）

```
packages/shared/src/
  types.ts           + displayMode / AudioReading / contentHash 字段 / 图表块
  contracts.ts       + 语音生成/状态/同步/试听接口
  hashing.ts         (新) 规范化正文→contentHash（纯函数，前后端共用）
  tokens.css / mock.ts  同步扩展
apps/server/src/
  data/
    db.ts            (新) 统一数据库连接与迁移（⛔ E）
    store.ts         从内存 mock 迁移到 db 实现，接口保持不变
  services/
    voiceService.ts  (新) 语音生成状态机、版本一致校验、重试
    syncService.ts   (新) 一分钟同步机制（⛔ C）
    tts/
      adapter.ts     (新) TTS 适配接口（可替换）
      mockAdapter.ts (新) 零成本占位实现，跑通全链路（⛔ D）
  validation.ts      + displayMode 校验、发布前语音门禁、图表块校验
  app.ts             + 语音/同步相关路由
apps/h5/src/
  components/
    AudioPlayerBar.vue   (新) 悬浮/迷你播放器 + 展开控制面板（G13/G14）
  views/
    ArticleView.vue      + 听文章入口、段落高亮、展示形式分流
    DynamicView.vue      + 阅读全文态接入朗读入口、音乐/朗读分离
apps/admin/src/
  views/ArticleEditorView.vue  + 展示形式单选、图表块、语音朗读分区、同步状态
docs/
  PRD.md / TECH_ARCHITECTURE.md / DATABASE_DESIGN.md / API_SPEC.md
  DEV_TASK_LIST.md / STAGE5_STATUS_AUDIT.md / STAGE5_GAP_ANALYSIS.md
  TEST_REPORT_STAGE5_M*.md
```

## 3. 关键技术决策

| 主题 | 决策 | 理由 / 记录 |
|---|---|---|
| 工程形态 | 保留 npm workspaces monorepo | 阶段一已验证，四端契约统一 |
| 前端框架 | Vue3 + Vite + TS（H5/后台） | 热更新、易迁微信小程序 |
| 后端 | Express + TS | 轻量、与现有代码一致，避免重写 |
| 数据库 | ⛔ 建议本地 SQLite 文件库（E） | 零外部依赖、H5/后台统一持久化、可平滑迁移；待拍板 |
| TTS | ⛔ 建议可替换适配层 + 零成本占位实现先跑通（D） | 无密钥环境可验收，避免未授权成本承诺；待拍板 |
| 语音生成与发布前检测 | ⛔ 建议 B1：发布前预生成就绪门禁 + 按需重建（B） | 体验稳定、版本可控；待拍板 |
| 版本一致性 | `contentHash` 绑定正文与语音，一致方可同步 | 防止音频与文本错位（`ARTICLE_AUDIO_READING_SPEC` §4、`CONTENT_MEDIA_STRATEGY` §5） |
| 一分钟同步 | ⛔ 语义待拍板（C） | 建议以同步队列 + 60s 延迟/轮询实现，解耦生成与发布 |
| 展示形式互斥 | `displayMode` 单选 + 服务端强校验 | 落地 `CONTENT_MEDIA_STRATEGY` §2 |
| 音频隔离 | 动态页背景音乐与朗读播放器独立实例，互斥发声 | 落地 `ARTICLE_AUDIO_READING_SPEC` §6 |
| 视觉 | 暂定 B 艺术编辑风，tokens 可配置，非定稿 | 遵循 Issue #2；定稿前不锁死 |

## 4. 内容与语音一致性链路（核心）

```
[后台编辑]
  save(article) ──► canonicalBody(article) ──► contentHash = sha256(...)
                 ──► 存 article.contentHash，旧 audioReading 标 stale
  ──► voiceService.ensure(articleId, contentHash)
        ├─ 调用 TTS adapter 生成分段音频 + 时间轴 / 段落定位
        ├─ 写 audioReading { status:'ready', contentHash, segments, url, duration }
        └─ 失败 → status:'failed'，可重试，阻断发布/同步
  ──► 发布门禁校验：audioReading.status==='ready' && audioReading.contentHash===article.contentHash
  ──► syncService.enqueue(articleId)  （仅版本一致后入队）
        └─ 按一分钟同步机制推进 published/visible 标记
[H5 读取]
  GET /api/articles/:id（仅 published 且已同步）
  ──► 听文章入口 + 悬浮播放器按 audioReading.segments 播放并高亮正文段落
```

## 5. 鉴权与安全
- 保持模拟鉴权 `x-demo-role`/`x-demo-user` + 审计；真实用户体系待产品拍板。
- 所有写操作经 `validateArticleInput` 与权限矩阵；错误统一 `{ ok:false, data:null, meta:{ message, code } }`。
- 不提交 API 密钥/真实凭据；`.env.example` 仅占位；mock 数据响应 `meta.source='mock'`。
- TTS adapter 的密钥通过环境变量注入，缺失时降级到 mockAdapter 并明确标注。

## 6. 平台降级与一致性
- H5 与后台共享契约与同一 API；小程序后续按相同数据模型适配，真机能力单独验证。
- 自动播放受限、图片/音频加载失败、减少动态效果偏好、离线/慢网均有降级路径。

## 7. 测试与 CI 策略
- 每模块交付：`docs/TEST_REPORT_STAGE5_M<n>.md`（单测/集成/E2E/HTTP 实测/截图录屏）。
- CI `verify`：安装 → 构建契约 → typecheck → lint → build → test。
- 分层测试：shared 纯函数（contentHash、displayMode、门禁）、server（store/validation/services/API）、H5（组件与交互，必要时引入组件测试）、端到端（后台发布→H5 展示→朗读）。
