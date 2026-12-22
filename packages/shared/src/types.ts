/**
 * 全端共享数据模型（H5 / 管理后台 / 小程序 / 服务端唯一事实来源）
 * 说明：板块与导航命名沿用产品基线 V2.0；内容条目为【模拟数据】，非真实资讯。
 * 阶段三（docs/CONTENT_EXPERIENCE_SPEC.md 唯一执行基准）：
 *   - 三层内容体验：固定卡片(A) → 动态展示页(B) → 完整文章阅读页(C)
 *   - 仅保留「收藏」「分享」，彻底移除作者/关注/点赞/评论/粉丝等社交字段与相关推荐
 *   - 新增 previewSegments / backgroundAudio(含授权) / bodyBlocks / sources
 */

/** 四大内容板块（不含个人知识管理板块） */
export type SectionKey = 'world' | 'worth' | 'behind' | 'angle'

/** 底部四个导航入口 */
export type NavKey = 'home' | 'discover' | 'library' | 'mine'

/** 文章发布状态：草稿 → 待审核 → 已发布 / 已退回；已发布可撤回为草稿 */
export type PublishStatus = 'draft' | 'pending_review' | 'published' | 'rejected'

/**
 * 第五阶段：文章展示形式（CONTENT_MEDIA_STRATEGY §2）
 * 普通图文 XOR 动态图文，必须且仅选一项；AI 朗读是通用辅助能力，不是第三种展示形式。
 */
export type DisplayMode = 'standard_article' | 'dynamic_article'

/** AI 语音朗读生成状态（第五阶段） */
export type VoiceStatus = 'none' | 'generating' | 'ready' | 'failed' | 'stale'

/** 内容同步状态（第五阶段：发布后延迟 60 秒对 H5 可见） */
export type SyncStatus = 'pending' | 'synced' | 'blocked'

/** 状态流转动作（含语音生成与同步的审计动作） */
export type PublishAction =
  | 'create'
  | 'update'
  | 'submit'
  | 'approve'
  | 'reject'
  | 'withdraw'
  | 'voice_generate'
  | 'sync'
  /** 后台管理扩展动作 */
  | 'publish_now'
  | 'schedule'
  | 'schedule_cancel'
  | 'takedown'
  | 'trash'
  | 'restore'
  | 'purge'
  | 'voice_config'

/** 按文章归档的媒体资源种类（后台「图片与图表 / 音频」） */
export type MediaKind = 'image' | 'chart' | 'audio'

/** 按文章单独上传的图片 / 图表资源 */
export interface MediaAsset {
  id: string
  articleId: string
  kind: MediaKind
  filename: string
  /** 站内静态路径，如 /api/admin/media/:id/file */
  url: string
  mimeType: string
  sizeBytes: number
  alt?: string
  caption?: string
  /** 图表图片的数据来源说明（图表图片必填） */
  sourceNote?: string
  createdAt: string
  createdBy: string
}

/** H5 用户行为类型（后台「用户管理」可查询；无社交元素） */
export type UserEventType = 'favorite' | 'unfavorite' | 'share' | 'read'

/** H5 用户行为记录 */
export interface UserEvent {
  id: string
  /** 匿名访客标识（localStorage 生成，未引入真实账号体系） */
  visitorId: string
  type: UserEventType
  articleId: string
  articleTitle: string
  timestamp: string
  meta?: { channel?: string; note?: string }
}

/** 全局 AI 语音音色配置（占位 TTS 下仅保存配置，不产生真实音频） */
export interface VoiceSettings {
  voiceId: string
  /** 语速倍率 0.5~2.0 */
  rate: number
  /** 音调 -1~1 */
  pitch: number
  /** 音量 0~1 */
  volume: number
  /** 输出格式标识 */
  format: 'mp3' | 'wav'
  updatedAt: string
  updatedBy: string
}

/** 单篇 AI 语音质量检测报告 */
export interface VoiceQualityReport {
  articleId: string
  status: VoiceStatus
  /** 占位 TTS 决策下的元数据质检是否通过（兼容 Stage5 契约） */
  passed: boolean
  /** 是否具备真实可播放音频文件（非占位地址）；未接入真实 TTS 前恒为 false */
  realAudioReady: boolean
  checks: Array<{ name: string; passed: boolean; detail: string }>
  checkedAt: string
}

/** AI 语音缓存条目 */
export interface VoiceCacheEntry {
  articleId: string
  title: string
  status: VoiceStatus
  contentHash: string
  version: number
  segmentCount: number
  durationMs?: number
  audioUrl?: string
  consistent: boolean
  updatedAt?: string
}

export interface SectionMeta {
  key: SectionKey
  title: string
  subtitle: string
  order: number
}

/** 信息源字段：仅录入元数据，禁止自动抓取或转载真实文章 */
export interface ArticleSourceInfo {
  name: string
  url: string
  copyrightNote: string
}

/** 动态展示分段：文本段或图片段（SPEC 第3节 previewSegments） */
export type PreviewSegment =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string; alt?: string; caption?: string }

/** 背景音频（可选，必须具备合法授权/来源记录；未授权不得发布） */
export interface BackgroundAudio {
  /** 音频文件 URL，需 http/https 或相对静态资源路径 */
  url: string
  /** 音乐名称（可选） */
  title?: string
  /** 来源说明（必填） */
  source: string
  /** 授权状态/许可说明（必填，如 CC0 / 自有版权 / 已获授权） */
  license: string
  /** 是否已获得合法授权：false 时禁止发布 */
  authorized: boolean
  /** 音频格式（可选，如 audio/mpeg） */
  mimeType?: string
  /** 文件大小字节（可选，用于格式/大小校验） */
  sizeBytes?: number
}

/** 信息图表类型（第五阶段：作为深度图文正文内容块，非独立媒介） */
export type ChartType = 'bar' | 'line' | 'pie' | 'map' | 'timeline' | 'flow' | 'compare'

/** 完整正文结构化内容块（SPEC 第3节 bodyBlocks；第五阶段新增 chart） */
export type BodyBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string; level?: 2 | 3 }
  | { type: 'image'; url: string; alt?: string; caption?: string }
  | { type: 'highlight'; title?: string; text: string }
  | { type: 'quote'; text: string; attribution?: string }
  | { type: 'data'; title?: string; items: Array<{ label: string; value: string }>; note?: string }
  | { type: 'source'; text: string; url?: string }
  | {
      /** 信息图表：须注明口径/单位/时间范围/来源，并提供朗读文字替代描述 */
      type: 'chart'
      chartType: ChartType
      title?: string
      /** 后台「图片与图表」上传的图表图片（图片化图表优先渲染此图） */
      imageUrl?: string
      /** 图表数据（结构化，按 chartType 解释；渲染层按能力适配；图片化图表可为空） */
      data: Array<{ label: string; value: string | number }>
      /** 数据口径 */
      caliber?: string
      /** 单位 */
      unit?: string
      /** 时间范围 */
      timeRange?: string
      /** 数据来源说明（必填） */
      sourceNote: string
      /** 朗读文字替代描述（必填，避免只读标题丢失关键信息） */
      altText: string
      note?: string
    }

/** AI 朗读分段定位（与正文块下标绑定，用于同步高亮） */
export interface AudioReadingSegment {
  /** 对应 bodyBlocks 下标 */
  blockIndex: number
  /** 朗读文本（来自正式正文，含图表文字替代） */
  text: string
  /** 分段音频 URL（按 TTS 实现可选） */
  audioUrl?: string
  startMs: number
  endMs: number
}

/** AI 语音朗读资源与版本状态（第五阶段：全文章必备） */
export interface AudioReading {
  status: VoiceStatus
  /** 必须与 Article.contentHash 一致才视为就绪且版本一致 */
  contentHash: string
  audioUrl?: string
  segments: AudioReadingSegment[]
  durationMs?: number
  version: number
  errorMessage?: string
  updatedAt?: string
}

/** 信息来源与参考资料条目（SPEC 第3节 sources） */
export interface ArticleSourceRef {
  label: string
  url?: string
  note?: string
}

export interface Article {
  id: string
  title: string
  /** 卡片/导读摘要（真实正文节选或摘要，非营销口号） */
  summary: string
  /** 兼容旧字段：纯文本正文（由 bodyBlocks 拼合，供搜索与迁移） */
  content: string
  /** 动态展示分段序列（B 页基于此处播放） */
  previewSegments: PreviewSegment[]
  /** 可选背景音乐（含授权状态与来源） */
  backgroundAudio?: BackgroundAudio
  /** 完整正文结构化内容块（C 页渲染） */
  bodyBlocks: BodyBlock[]
  /** 信息来源与参考资料 */
  sources: ArticleSourceRef[]
  /** 第五阶段：展示形式，普通图文 XOR 动态图文 */
  displayMode: DisplayMode
  /** 第五阶段：正文规范化哈希，语音版本一致性基准 */
  contentHash: string
  /** 第五阶段：AI 语音朗读资源与版本状态 */
  audioReading: AudioReading
  /** 第五阶段：同步状态（发布后延迟 60 秒对 H5 可见） */
  syncStatus: SyncStatus
  /** 第五阶段：实际同步可见时间 */
  syncAt?: string
  section: SectionKey
  tags: string[]
  readMinutes: number
  /** 封面图 URL；为空时前端用 accent 占位 */
  cover?: string
  /** 信息源元数据 */
  sourceInfo: ArticleSourceInfo
  /** 兼容旧字段：展示用来源名（= sourceInfo.name） */
  source: string
  status: PublishStatus
  /** 退回原因（仅 rejected 状态有值） */
  rejectReason?: string
  createdAt: string
  updatedAt: string
  /** 发布时间（仅 published 有值） */
  publishedAt?: string
  /** 后台扩展：定时发布时间（ISO 字符串，到期自动走发布门禁并发布） */
  scheduledAt?: string
  /** 后台扩展：紧急下架时间 */
  takedownAt?: string
  /** 后台扩展：回收站标记（仍保留原 status，不破坏既有状态机） */
  inTrash?: boolean
  /** 创建/最后操作者（模拟鉴权身份，仅后台审计，不对用户展示） */
  createdBy?: string
  updatedBy?: string
  isFeatured?: boolean
  isTodayBrief?: boolean
  /** 视觉占位色，仅用于骨架阶段区分卡片，不代表最终视觉规范 */
  accent: string
}

/** 新建/编辑文章输入（服务端校验必填项与字段长度） */
export interface ArticleInput {
  title: string
  summary: string
  content: string
  previewSegments: PreviewSegment[]
  backgroundAudio?: BackgroundAudio
  bodyBlocks: BodyBlock[]
  sources: ArticleSourceRef[]
  /** 第五阶段：展示形式必填且二选一 */
  displayMode: DisplayMode
  section: SectionKey
  tags: string[]
  readMinutes: number
  cover?: string
  sourceInfo: ArticleSourceInfo
  isFeatured?: boolean
  isTodayBrief?: boolean
  accent?: string
}

/** 操作审计记录 */
export interface AuditLog {
  id: string
  timestamp: string
  /** 操作者显示名 */
  actor: string
  /** 操作者角色 */
  actorRole: UserRole
  action: PublishAction
  articleId: string
  articleTitle: string
  /** 补充说明，如退回原因 */
  detail?: string
}

/** 分页结果 */
export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/** 列表查询：筛选 / 搜索 / 分页 / 排序 */
export interface ArticleQuery {
  section?: SectionKey
  status?: PublishStatus
  q?: string
  featured?: boolean
  today?: boolean
  page?: number
  pageSize?: number
  sort?: 'newest' | 'oldest' | 'updated'
}

export type UserRole = 'viewer' | 'editor' | 'admin'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: UserRole
}

export interface ApiResponse<T> {
  ok: boolean
  data: T
  /** 明确标注数据来源，禁止把模拟数据伪装成真实数据 */
  meta: {
    source: 'mock' | 'real'
    timestamp: string
    message?: string
    /** 统一错误码（仅错误响应存在） */
    code?: string
    /** 分页元信息（仅分页响应存在） */
    pagination?: Omit<Paged<unknown>, 'items'>
  }
}

export interface ApiErrorBody {
  ok: false
  data: null
  meta: {
    source: 'mock' | 'real'
    timestamp: string
    message: string
    code: string
  }
}

export interface HealthData {
  status: 'ok'
  service: string
  version: string
  dataSource: 'mock' | 'real'
  uptimeSeconds: number
}

/** 状态机：定义合法的状态流转，服务端据此强校验 */
export const PUBLISH_TRANSITIONS: Record<PublishStatus, Partial<Record<PublishAction, PublishStatus>>> = {
  draft: { submit: 'pending_review', update: 'draft' },
  pending_review: { approve: 'published', reject: 'rejected' },
  rejected: { submit: 'pending_review', update: 'rejected' },
  published: { withdraw: 'draft', update: 'published' },
}

/** 状态中文名（供前端展示，唯一事实来源） */
export const STATUS_LABELS: Record<PublishStatus, string> = {
  draft: '草稿',
  pending_review: '待审核',
  published: '已发布',
  rejected: '已退回',
}

/** 背景音频发布门禁（前后端共用唯一事实来源）：返回错误文案，null 表示可发布 */
export function audioPublishError(audio: BackgroundAudio | undefined): string | null {
  if (!audio) return null
  if (!audio.url || !audio.url.trim()) return '背景音乐 URL 不能为空'
  if (!/^https?:\/\//i.test(audio.url) && !audio.url.startsWith('/')) {
    return '背景音乐 URL 需为 http/https 或站内路径'
  }
  if (!audio.source || !audio.source.trim()) return '背景音乐须填写来源说明'
  if (!audio.license || !audio.license.trim()) return '背景音乐须填写授权状态/许可说明'
  if (!audio.authorized) return '背景音乐未获合法授权，不得发布'
  if (audio.sizeBytes !== undefined && audio.sizeBytes > 20 * 1024 * 1024) {
    return '背景音乐文件不得超过 20MB'
  }
  return null
}
