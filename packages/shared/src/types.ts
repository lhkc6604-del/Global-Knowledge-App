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

/** 状态流转动作 */
export type PublishAction =
  | 'create'
  | 'update'
  | 'submit'
  | 'approve'
  | 'reject'
  | 'withdraw'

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

/** 完整正文结构化内容块（SPEC 第3节 bodyBlocks） */
export type BodyBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string; level?: 2 | 3 }
  | { type: 'image'; url: string; alt?: string; caption?: string }
  | { type: 'highlight'; title?: string; text: string }
  | { type: 'quote'; text: string; attribution?: string }
  | { type: 'data'; title?: string; items: Array<{ label: string; value: string }>; note?: string }
  | { type: 'source'; text: string; url?: string }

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
