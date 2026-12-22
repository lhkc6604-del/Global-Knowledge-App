import { API_PATHS, type AdminOverviewData, type ApiResponse, type Article, type AuthUser, type LoginRequest, type SectionMeta } from '@gka/shared'

const BASE = import.meta.env.VITE_API_BASE || '/api'

async function request<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const res = await fetch(`${BASE}${path.replace(/^\/api/, '')}`, init)
  const body = await res.json()
  if (!res.ok) throw new Error(body?.meta?.message || `HTTP ${res.status}`)
  return body
}

export const api = {
  health: () => request<{ status: string; dataSource: string }>(API_PATHS.health),
  sections: () => request<SectionMeta[]>(API_PATHS.sections),
  articles: () => request<Article[]>(API_PATHS.adminArticles),
  overview: () => request<AdminOverviewData>(API_PATHS.adminOverview),
  login: (payload: LoginRequest) =>
    request<{ user: AuthUser; token: string }>(API_PATHS.authLogin, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }),
}
