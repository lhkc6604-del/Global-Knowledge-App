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
  /** 服务端相关推荐路由 */
  articleRelatedPattern: '/api/articles/:id/related',
  /** 客户端调用用，对真实 id 编码 */
  articleDetail: (id: string) => `/api/articles/${encodeURIComponent(id)}`,
  articleRelated: (id: string) => `/api/articles/${encodeURIComponent(id)}/related`,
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
