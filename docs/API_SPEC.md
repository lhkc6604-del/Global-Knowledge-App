# 第五阶段 · API 接口规范

> 状态：契约基线；新增接口含待拍板项（B/C/D），见 `STAGE5_GAP_ANALYSIS.md` §6。
> 统一约定：所有响应形状 `{ ok, data, meta:{ source:'mock'|'real', timestamp, message?, code?, pagination? } }`；错误 `{ ok:false, data:null, meta:{ message, code } }`。
> 管理端写操作需请求头 `x-demo-role: editor|admin`、`x-demo-user: <username>`（模拟鉴权，接入真实鉴权后替换）。

## 1. 现有接口（保持兼容）

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/api/health` | 公开 | 健康检查、版本、数据源 |
| GET | `/api/sections` | 公开 | 四大板块 |
| GET | `/api/articles` | 公开 | 已发布列表，支持 `section/q/featured/today/page/pageSize/sort` |
| GET | `/api/articles/:id` | 公开 | 已发布详情 |
| POST | `/api/auth/login` | 公开 | 模拟登录 |
| GET | `/api/auth/me` | 登录 | 当前身份 |
| GET | `/api/admin/overview` | editor/admin | 仪表盘 |
| GET | `/api/admin/articles` | editor/admin | 管理端列表（全状态） |
| GET | `/api/admin/articles/:id` | editor/admin | 管理端详情 |
| POST | `/api/admin/articles` | editor/admin | 新建草稿 |
| PUT | `/api/admin/articles/:id` | editor/admin | 保存修改 |
| POST | `/api/admin/articles/:id/:action` | 见权限矩阵 | submit/approve/reject/withdraw |
| GET | `/api/admin/audit-logs` | editor/admin | 审计日志 |

> 已移除：`/api/articles/:id/related`（相关推荐，SPEC 第7节）。

## 2. 数据模型扩展（`@gka/shared`）

```ts
type DisplayMode = 'standard_article' | 'dynamic_article'

type VoiceStatus = 'none' | 'generating' | 'ready' | 'failed' | 'stale'
type SyncStatus = 'pending' | 'synced' | 'blocked'

interface AudioReadingSegment {
  blockIndex: number      // 对应 bodyBlocks 下标，用于同步高亮
  text: string            // 朗读文本（含图表文字替代）
  audioUrl?: string       // 分段音频（按 TTS 实现）
  startMs: number
  endMs: number
}

interface AudioReading {
  status: VoiceStatus
  contentHash: string     // 必须 === article.contentHash 才就绪一致
  audioUrl?: string
  segments: AudioReadingSegment[]
  durationMs?: number
  version: number
  errorMessage?: string
  updatedAt?: string
}

// Article 新增字段：displayMode、contentHash、audioReading、syncStatus、syncAt
// BodyBlock 新增：{ type:'chart'; chartType:'bar'|'line'|'pie'|'map'|'timeline'|'flow'|'compare';
//   title?: string; data: unknown; unit?: string; timeRange?: string;
//   sourceNote: string; altText: string }  // altText 用于朗读文字替代
```

## 3. 新增接口（第五阶段）

> ⛔ 以下接口语义依赖待拍板项 B/C/D，签名以建议方案为准，拍板后固化。

### 3.1 语音朗读（公开）
| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/articles/:id/audio` | 返回已发布文章的 `audioReading`（状态、音频 URL、分段定位、时长、版本）；未就绪返回明确状态与错误码，H5 降级提示重试，不影响图文阅读 |

### 3.2 语音生成与检测（管理端）
| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/api/admin/articles/:id/voice/generate` | editor/admin | 按当前 `contentHash` 触发（重新）生成语音；返回 `audioReading` 状态（generating/ready/failed） |
| GET | `/api/admin/articles/:id/voice` | editor/admin | 查询语音状态、版本、错误、与正文 `contentHash` 一致性 |
| POST | `/api/admin/articles/:id/voice/retry` | editor/admin | 失败重试 |

### 3.3 同步机制（管理端）
| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/api/admin/articles/:id/sync` | editor/admin | 查询同步状态与预计可见时间 |
| POST | `/api/admin/articles/:id/sync/run` | admin | 手动触发同步（版本一致才允许；⛔ C） |

### 3.4 发布校验增强（现有 `approve`）
- `POST /api/admin/articles/:id/approve` 门禁扩展为：
  1. `displayMode` 合法且对应内容完整（普通图文→`bodyBlocks`；动态图文→`previewSegments`）
  2. `audioReading.status === 'ready'` 且 `audioReading.contentHash === article.contentHash`（⛔ B）
  3. `backgroundAudio` 如有则授权通过（`422 AUDIO_LICENSE_REQUIRED`）
  4. `sources` 与 `sourceInfo` 完整
- 不满足返回 `422 PUBLISH_GATE_FAILED`，`meta.message` 列出具体未通过项。

## 4. 错误码

| code | HTTP | 说明 |
|---|---|---|
| `VALIDATION_ERROR` | 400 | 字段校验失败（含 displayMode 必填、图表块缺口径/来源） |
| `UNAUTHORIZED` | 401 | 未登录或缺少角色头 |
| `FORBIDDEN` | 403 | 角色无权执行动作 |
| `NOT_FOUND` | 404 | 资源不存在或未发布 |
| `INVALID_TRANSITION` | 409 | 非法状态流转 |
| `REASON_REQUIRED` | 400 | 退回需填原因 |
| `AUDIO_LICENSE_REQUIRED` | 422 | 背景音乐未授权 |
| `PUBLISH_GATE_FAILED` | 422 | 发布门禁未通过（展示形式/语音就绪/版本一致/来源） |
| `VOICE_NOT_READY` | 409 | 语音未就绪或版本不一致，禁止同步 |
| `TTS_UNAVAILABLE` | 503 | TTS 服务不可用（降级提示重试） |

## 5. 统一性与版本约束
- 所有契约先在 `packages/shared/src/contracts.ts` + `types.ts` 定义，再同步到服务端与前端。
- `contentHash` 算法由 `packages/shared/src/hashing.ts` 提供纯函数，前后端一致。
- 小程序后续复用同一契约，平台差异仅在客户端实现层适配。
