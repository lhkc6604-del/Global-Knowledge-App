/**
 * 全端共享数据模型（H5 / 管理后台 / 小程序 / 服务端唯一事实来源）
 * 说明：板块与导航命名沿用产品基线 V2.0；内容条目为【模拟数据】，非真实资讯。
 * 阶段二（Issue #4）：扩展文章发布工作流、信息源字段、操作审计与分页契约。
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

export interface Article {
  id: string
  title: string
  summary: string
  /** 正文（模拟内容为占位文本） */
  content: string
  section: SectionKey
  tags: string[]
  readMinutes: number
  /** 封面图 URL；为空时前端用 accent 占位 */
  cover?: string
  /** 作者 / 来源说明 */
  author: string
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
  /** 创建/最后操作者（模拟鉴权身份） */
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
  section: SectionKey
  tags: string[]
  readMinutes: number
  cover?: string
  author: string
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
