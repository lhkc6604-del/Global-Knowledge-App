import {
  API_PATHS,
  type ApiResponse,
  type Article,
  type ArticleQuery,
  type HealthData,
  type Paged,
  type SectionMeta,
} from '@gka/shared'

const BASE = import.meta.env.VITE_API_BASE || '/api'

async function request<T>(path: string): Promise<ApiResponse<T>> {
  const res = await fetch(`${BASE}${path.replace(/^\/api/, '')}`)
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try { message = (await res.json())?.meta?.message || message } catch { /* ignore */ }
    throw new Error(message)
  }
  return res.json()
}

function qs(q: Partial<ArticleQuery> = {}): string {
  const p = new URLSearchParams()
  if (q.section) p.set('section', q.section)
  if (q.q) p.set('q', q.q)
  if (q.featured) p.set('featured', '1')
  if (q.today) p.set('today', '1')
  if (q.page) p.set('page', String(q.page))
  if (q.pageSize) p.set('pageSize', String(q.pageSize))
  if (q.sort) p.set('sort', q.sort)
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  health: () => request<HealthData>(API_PATHS.health),
  sections: () => request<SectionMeta[]>(API_PATHS.sections),
  /** 公开列表：服务端只返回已发布内容 */
  articles: (q: Partial<ArticleQuery> = {}) => request<Paged<Article>>(`${API_PATHS.articles}${qs(q)}`),
  article: (id: string) => request<Article>(API_PATHS.articleDetail(id)),
  related: (id: string) => request<Article[]>(API_PATHS.articleRelated(id)),
}
