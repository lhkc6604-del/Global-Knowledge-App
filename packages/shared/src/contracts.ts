/**
 * 全端共享 API 契约（路径与请求/响应形状）。
 * 任何一端修改契约前须同步更新此处，保证 H5 / 后台 / 小程序 / 服务端一致。
 */

export const API_PATHS = {
  health: '/api/health',
  sections: '/api/sections',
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
} as const

export interface LoginRequest {
  username: string
  password: string
}

export interface AdminOverviewData {
  articleCount: number
  sectionCount: number
  dataSource: 'mock' | 'real'
  recentArticles: Array<{ id: string; title: string; section: string }>
}
