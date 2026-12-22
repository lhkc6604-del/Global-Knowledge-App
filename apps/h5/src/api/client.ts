import { API_PATHS, type ApiResponse } from '@gka/shared'

const BASE = import.meta.env.VITE_API_BASE || '/api'

async function request<T>(path: string): Promise<ApiResponse<T>> {
  const res = await fetch(`${BASE}${path.replace(/^\/api/, '')}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export const api = {
  health: () => request<import('@gka/shared').HealthData>(API_PATHS.health),
  sections: () => request<import('@gka/shared').SectionMeta[]>(API_PATHS.sections),
  articles: (q = '') => request<import('@gka/shared').Article[]>(`${API_PATHS.articles}${q}`),
  article: (id: string) => request<import('@gka/shared').Article>(API_PATHS.articleDetail(id)),
}
