# 第五阶段 · 数据库设计

> 状态：设计方案；选型待拍板（E：建议本地 SQLite 文件库，见 `STAGE5_GAP_ANALYSIS.md` §6）。
> 目标：H5 与后台共用同一持久化数据库，替换当前进程内内存 mock，重启不丢失。

## 1. 选型说明

| 方案 | 优点 | 缺点 | 结论 |
|---|---|---|---|
| 本地 SQLite 文件库 | 零外部服务、单文件、事务安全、Node 原生支持良好、易备份迁移 | 单机并发有限（演示/单机足够） | ⛔ **推荐（E1）** |
| 外部数据库（MySQL/PostgreSQL） | 高并发、生产级 | 需连接信息、运维与成本 | ⛔ 指定时采用（E2） |
| 内存 mock（现状） | 零配置 | 重启丢失、无法验证统一持久化 | 仅作开发降级，不作为第五阶段目标 |

数据访问层封装为 `apps/server/src/data/db.ts`，`store.ts` 对外接口保持不变；`meta.source` 随 `DATA_SOURCE` 标注 `mock`/`real`，真实库接入后如实标注，不伪装。

## 2. 实体关系

```
sections ──1:N──> articles ──1:1──> article_voice_reading
                     │                     │
                     ├──1:N──> article_audit_logs
                     └── (JSON 字段) preview_segments / body_blocks / sources / background_audio
```

- 结构化正文块 `body_blocks`、动态预览分段 `preview_segments`、来源 `sources`、背景音乐 `background_audio` 采用 JSON 列存储（内容型、随文章整体读写、版本一致性以 `content_hash` 保证），避免多表 join 与迁移复杂度。
- 缓存/同步状态使用独立列，便于查询与索引。

## 3. 表结构

### 3.1 `sections`（板块）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| key | TEXT | PK | world / worth / behind / angle |
| title | TEXT | NOT NULL | 板块名 |
| subtitle | TEXT | NOT NULL | 副标题 |
| order_no | INTEGER | NOT NULL | 排序 |

### 3.2 `articles`（文章主表）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | 文章唯一 ID |
| title | TEXT | NOT NULL | 2~120 字符 |
| summary | TEXT | NOT NULL | 卡片摘要/导读 2~400 |
| content | TEXT | NOT NULL | 由 body_blocks 拼合纯文本（搜索兼容） |
| display_mode | TEXT | NOT NULL | **新增**：`standard_article` \| `dynamic_article`，CHECK 二选一 |
| preview_segments | TEXT(JSON) | NOT NULL | 动态预览分段序列 |
| body_blocks | TEXT(JSON) | NOT NULL | 完整正文结构化块（含信息图表块） |
| sources | TEXT(JSON) | NOT NULL | 信息来源与参考资料 |
| background_audio | TEXT(JSON) | NULL | 可选背景音乐（含授权状态） |
| content_hash | TEXT | NOT NULL | **新增**：正文规范化哈希，版本一致性基准 |
| section | TEXT | NOT NULL | FK → sections.key |
| tags | TEXT(JSON) | NOT NULL | 标签 |
| read_minutes | INTEGER | NOT NULL | 1~120 |
| cover | TEXT | NULL | 封面 URL |
| accent | TEXT | NOT NULL | 占位色 |
| source_name | TEXT | NOT NULL | 信息源名称 |
| source_url | TEXT | NULL | 信息源 URL |
| copyright_note | TEXT | NOT NULL | 版权/授权备注 |
| status | TEXT | NOT NULL | draft / pending_review / published / rejected |
| reject_reason | TEXT | NULL | 退回原因 |
| sync_status | TEXT | NOT NULL | **新增**：`pending` \| `synced` \| `blocked`（一分钟同步） |
| sync_at | TEXT | NULL | **新增**：实际同步可见时间 |
| is_featured | INTEGER | NOT NULL DEFAULT 0 | 首页精选 |
| is_today_brief | INTEGER | NOT NULL DEFAULT 0 | 今日值得了解 |
| created_at / updated_at / published_at | TEXT | — | ISO 时间 |
| created_by / updated_by | TEXT | — | 后台审计身份 |

索引：`idx_articles_status_published(status, published_at)`、`idx_articles_section(section)`、`idx_articles_sync(sync_status)`、`idx_articles_content_hash(content_hash)`。

### 3.3 `article_voice_reading`（AI 朗读，1:1）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| article_id | TEXT | PK, FK → articles.id | 关联文章 |
| status | TEXT | NOT NULL | none / generating / ready / failed / stale |
| content_hash | TEXT | NOT NULL | **必须等于文章的 content_hash 才为就绪一致** |
| audio_url | TEXT | NULL | 朗读音频资源 URL（或分段资源根） |
| segments | TEXT(JSON) | NOT NULL | 段落定位/时间轴/朗读文本替代（同步高亮依据） |
| duration_ms | INTEGER | NULL | 总时长 |
| version | INTEGER | NOT NULL | 语音版本号，正文变更递增 |
| error_message | TEXT | NULL | 生成失败原因 |
| updated_at | TEXT | NOT NULL | 更新时间 |

### 3.4 `article_audit_logs`（操作审计）
| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | 日志 ID |
| timestamp | TEXT | NOT NULL | 时间 |
| actor / actor_role | TEXT | NOT NULL | 操作者与角色 |
| action | TEXT | NOT NULL | create/update/submit/approve/reject/withdraw/voice_generate/sync |
| article_id | TEXT | NOT NULL | 文章 ID |
| article_title | TEXT | NOT NULL | 文章标题 |
| detail | TEXT | NULL | 补充说明/退回原因 |

### 3.5 `users`（⛔ 待产品拍板账号体系 G）
当前为模拟鉴权（`MOCK_USERS` + 请求头）。真实账号/密码加密/权限体系待产品拍板，本阶段不擅自发明。

## 4. 数据迁移与一致性约束
- 首次启动：由 `MOCK_ARTICLES` 种子数据初始化库；此后以库为准。
- 迁移脚本：CREATE TABLE IF NOT EXISTS + 版本化 `schema_migrations`，避免重写共享历史数据。
- 一致性事务：文章保存与 `content_hash` 更新同事务；语音生成成功后校验 `voice.content_hash === article.content_hash` 才置 `ready` 并入同步队列。
- 同步可见性：公开查询 `listPublic` 过滤 `status='published' AND sync_status='synced'`（具体语义待拍板 C）。

## 5. mock 与真实数据边界
- `DATA_SOURCE=mock`：内存实现，用于无数据库环境演示，响应显式标注 `meta.source='mock'`。
- `DATA_SOURCE=real`：数据库实现，重启持久，响应标注 `meta.source='real'`。
- 所有示例内容仍标注「【示例】」，不视为真实资讯。
