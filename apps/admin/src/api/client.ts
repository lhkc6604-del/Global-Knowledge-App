import {
  API_PATHS,
  type AdminOverviewData,
  type ApiResponse,
  type Article,
  type ArticleInput,
  type ArticleQuery,
  type AuditLog,
  type AuthUser,
  type LoginRequest,
  type Paged,
  type PublishAction,
  type SectionMeta,
} from '@gka/shared'
import { auth } from '../stores/auth'

const BASE = import.meta.env.VITE_API_BASE || '/api'

async function request<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  }
  // 模拟鉴权：把当前登录角色的身份通过请求头传给服务端做权限与审计
  const user = auth.state.user
  if (user && (user.role === 'admin' || user.role === 'editor')) {
    headers['x-demo-role'] = user.role
    headers['x-demo-user'] = user.username
  }
  if (init?.body && !headers['content-type']) headers['content-type'] = 'application/json'
  const res = await fetch(`${BASE}${path.replace(/^\/api/, '')}`, { ...init, headers })
  const body = await res.json()
  if (!res.ok) throw new Error(body?.meta?.message || `HTTP ${res.status}`)
  return body
}

function qs(q: Partial<ArticleQuery> = {}): string {
  const p = new URLSearchParams()
  if (q.section) p.set('section', q.section)
  if (q.status) p.set('status', q.status)
  if (q.q) p.set('q', q.q)
  if (q.page) p.set('page', String(q.page))
  if (q.pageSize) p.set('pageSize', String(q.pageSize))
  if (q.sort) p.set('sort', q.sort)
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  health: () => request<{ status: string; dataSource: string }>(API_PATHS.health),
  sections: () => request<SectionMeta[]>(API_PATHS.sections),
  overview: () => request<AdminOverviewData>(API_PATHS.adminOverview),
  articles: (q: Partial<ArticleQuery> = {}) => request<Paged<Article>>(`${API_PATHS.adminArticles}${qs(q)}`),
  article: (id: string) => request<Article>(API_PATHS.adminArticleDetail(id)),
  auditLogs: (page = 1, pageSize = 20) =>
    request<Paged<AuditLog>>(`${API_PATHS.adminAuditLogs}?page=${page}&pageSize=${pageSize}`),
  create: (payload: ArticleInput) =>
    request<Article>(API_PATHS.adminArticles, { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: string, payload: ArticleInput) =>
    request<Article>(API_PATHS.adminArticleDetail(id), { method: 'PUT', body: JSON.stringify(payload) }),
  action: (id: string, action: PublishAction, reason?: string) =>
    request<Article>(API_PATHS.adminArticleAction(id, action), {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    }),
  /** 第五阶段：按当前正文版本生成/重建语音 */
  voiceGenerate: (id: string) =>
    request<Article['audioReading']>(API_PATHS.adminArticleVoiceGenerate(id), { method: 'POST' }),
  voiceRetry: (id: string) =>
    request<Article['audioReading']>(API_PATHS.adminArticleVoiceRetry(id), { method: 'POST' }),
  login: (payload: LoginRequest) =>
    request<{ user: AuthUser; token: string }>(API_PATHS.authLogin, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}
