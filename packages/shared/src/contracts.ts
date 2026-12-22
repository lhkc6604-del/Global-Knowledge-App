/**
 * 全端共享 API 契约（路径与请求/响应形状）。
 * 任何一端修改契约前须同步更新此处，保证 H5 / 后台 / 小程序 / 服务端一致。
 * 阶段二（Issue #4）：公开接口只返回已发布内容；管理端提供完整发布工作流与审计。
 */
import type { AuditLog, PublishAction, PublishStatus, SectionKey } from './types.js'

export const API_PATHS = {
  health: '/api/health',
  sections: '/api/sections',
  /** 公开文章列表：仅已发布，支持筛选/搜索/分页/排序 */
  articles: '/api/articles',
  /** 服务端 Express 路由注册用，占位符不编码 */
  articleDetailPattern: '/api/articles/:id',
  /** 客户端调用用，对真实 id 编码 */
  articleDetail: (id: string) => `/api/articles/${encodeURIComponent(id)}`,
  featured: '/api/articles?featured=1',
  todayBrief: '/api/articles?today=1',

  authLogin: '/api/auth/login',
  authMe: '/api/auth/me',
  adminOverview: '/api/admin/overview',
  adminArticles: '/api/admin/articles',
  /** 服务端路由注册用 */
  adminArticleDetailPattern: '/api/admin/articles/:id',
  adminArticleActionPattern: '/api/admin/articles/:id/:action',
  /** 客户端调用用 */
  adminArticleDetail: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}`,
  adminArticleAction: (id: string, action: PublishAction) =>
    `/api/admin/articles/${encodeURIComponent(id)}/${action}`,
  adminAuditLogs: '/api/admin/audit-logs',

  /** 第五阶段：AI 语音朗读（公开，仅已发布且已同步） */
  articleAudioPattern: '/api/articles/:id/audio',
  articleAudio: (id: string) => `/api/articles/${encodeURIComponent(id)}/audio`,
  /** 第五阶段：管理端语音生成/查询/重试（Pattern 供服务端注册，函数供客户端调用） */
  adminArticleVoicePattern: '/api/admin/articles/:id/voice',
  adminArticleVoice: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/voice`,
  adminArticleVoiceGeneratePattern: '/api/admin/articles/:id/voice/generate',
  adminArticleVoiceGenerate: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/voice/generate`,
  adminArticleVoiceRetryPattern: '/api/admin/articles/:id/voice/retry',
  adminArticleVoiceRetry: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/voice/retry`,
  /** 第五阶段：管理端同步状态查询/手动触发 */
  adminArticleSyncPattern: '/api/admin/articles/:id/sync',
  adminArticleSync: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/sync`,
  adminArticleSyncRunPattern: '/api/admin/articles/:id/sync/run',
  adminArticleSyncRun: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/sync/run`,

  /** 后台管理扩展：板块配置 */
  adminSections: '/api/admin/sections',
  /** 后台管理扩展：按文章归档的媒体资源（图片 / 图表图片） */
  adminMedia: '/api/admin/media',
  adminMediaUpload: '/api/admin/media/upload',
  /** 公开媒体文件读取（H5 展示文章图片/图表，无需登录） */
  mediaFilePattern: '/api/media/:id/file',
  mediaFile: (id: string) => `/api/media/${encodeURIComponent(id)}/file`,
  adminMediaDelete: (id: string) => `/api/admin/media/${encodeURIComponent(id)}`,
  /** 后台管理扩展：H5 用户行为查询 */
  adminUserEvents: '/api/admin/user-events',
  /** H5 公开行为上报（收藏 / 分享 / 阅读） */
  userEvents: '/api/events',
  /** 后台管理扩展：AI 语音音色配置与缓存 */
  adminVoiceSettings: '/api/admin/voice/settings',
  adminVoiceQualityPattern: '/api/admin/articles/:id/voice/quality',
  adminVoiceQuality: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/voice/quality`,
  adminVoiceCache: '/api/admin/voice/cache',
  adminVoiceCacheClear: '/api/admin/voice/cache/clear',
  /** 后台管理扩展：发布管理动作 */
  adminArticlePublishNowPattern: '/api/admin/articles/:id/publish-now',
  adminArticlePublishNow: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/publish-now`,
  adminArticleSchedulePattern: '/api/admin/articles/:id/schedule',
  adminArticleSchedule: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/schedule`,
  adminArticleScheduleCancelPattern: '/api/admin/articles/:id/schedule/cancel',
  adminArticleScheduleCancel: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/schedule/cancel`,
  adminArticleTakedownPattern: '/api/admin/articles/:id/takedown',
  adminArticleTakedown: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/takedown`,
  adminArticleTrashPattern: '/api/admin/articles/:id/trash',
  adminArticleTrash: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/trash`,
  adminArticleRestorePattern: '/api/admin/articles/:id/restore',
  adminArticleRestore: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/restore`,
  adminArticlePurgePattern: '/api/admin/articles/:id/purge',
  adminArticlePurge: (id: string) => `/api/admin/articles/${encodeURIComponent(id)}/purge`,
} as const

export interface LoginRequest {
  username: string
  password: string
}

export interface RejectRequest {
  reason: string
}

export interface AdminOverviewData {
  articleCount: number
  publishedCount: number
  pendingReviewCount: number
  draftCount: number
  rejectedCount: number
  sectionCount: number
  dataSource: 'mock' | 'real'
  recentArticles: Array<{ id: string; title: string; section: SectionKey; status: PublishStatus }>
  recentLogs: AuditLog[]
}

/** 管理端请求身份：模拟鉴权，通过请求头传递，接入真实鉴权后替换 */
export interface DemoActorHeaders {
  'x-demo-role': 'editor' | 'admin'
  'x-demo-user': string
}
