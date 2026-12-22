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
  type MediaAsset,
  type MediaKind,
  type Paged,
  type PublishAction,
  type SectionMeta,
  type UserEvent,
  type UserEventType,
  type VoiceCacheEntry,
  type VoiceQualityReport,
  type VoiceSettings,
} from '@gka/shared'
import { auth } from '../stores/auth'

const BASE = import.meta.env.VITE_API_BASE || '/api'

async function request<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  }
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

export interface AdminMetrics {
  mediaCount: number
  eventCount: number
  voiceReadyCount: number
  voiceStaleCount: number
  scheduledCount: number
  trashCount: number
  sectionCount: number
}

export interface EventStats {
  total: number
  favorites: number
  shares: number
  reads: number
  visitors: number
  topArticles: Array<{ articleId: string; title: string; favorites: number; shares: number; reads: number }>
}

export const api = {
  health: () => request<{ status: string; dataSource: string }>(API_PATHS.health),
  sections: () => request<SectionMeta[]>(API_PATHS.sections),
  overview: () => request<AdminOverviewData & AdminMetrics>(API_PATHS.adminOverview),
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
  voiceGet: (id: string) => request<Article['audioReading']>(API_PATHS.adminArticleVoice(id)),
  syncGet: (id: string) => request<{ syncStatus: Article['syncStatus']; syncAt?: string; consistent: boolean }>(API_PATHS.adminArticleSync(id)),
  syncRun: (id: string) => request<{ syncStatus: Article['syncStatus']; syncAt?: string }>(API_PATHS.adminArticleSyncRun(id), { method: 'POST' }),
  voiceQuality: (id: string) => request<VoiceQualityReport>(API_PATHS.adminVoiceQuality(id)),
  voiceSettings: () => request<VoiceSettings>(API_PATHS.adminVoiceSettings),
  saveVoiceSettings: (payload: VoiceSettings) =>
    request<VoiceSettings>(API_PATHS.adminVoiceSettings, { method: 'PUT', body: JSON.stringify(payload) }),
  voiceCache: () => request<VoiceCacheEntry[]>(API_PATHS.adminVoiceCache),
  clearVoiceCache: (articleId?: string) =>
    request<{ cleared: number }>(API_PATHS.adminVoiceCacheClear, {
      method: 'POST', body: JSON.stringify(articleId ? { articleId } : {}),
    }),

  /* 后台管理系统扩展 */
  adminSections: () => request<SectionMeta[]>(API_PATHS.adminSections),
  updateSection: (payload: SectionMeta) =>
    request<SectionMeta>(API_PATHS.adminSections, { method: 'PUT', body: JSON.stringify(payload) }),
  media: (articleId?: string, kind?: MediaKind) => {
    const p = new URLSearchParams()
    if (articleId) p.set('articleId', articleId)
    if (kind) p.set('kind', kind)
    const s = p.toString()
    return request<MediaAsset[]>(`${API_PATHS.adminMedia}${s ? `?${s}` : ''}`)
  },
  uploadMedia: (payload: {
    articleId: string
    kind: MediaKind
    filename: string
    mimeType: string
    dataBase64: string
    alt?: string
    caption?: string
    sourceNote?: string
  }) => request<MediaAsset>(API_PATHS.adminMediaUpload, { method: 'POST', body: JSON.stringify(payload) }),
  deleteMedia: (id: string) => request<{ deleted: boolean }>(API_PATHS.adminMediaDelete(id), { method: 'DELETE' }),
  userEvents: (filter: { type?: UserEventType; visitorId?: string; articleId?: string } = {}) => {
    const p = new URLSearchParams()
    if (filter.type) p.set('type', filter.type)
    if (filter.visitorId) p.set('visitorId', filter.visitorId)
    if (filter.articleId) p.set('articleId', filter.articleId)
    const s = p.toString()
    return request<UserEvent[]>(`${API_PATHS.adminUserEvents}${s ? `?${s}` : ''}`)
  },
  eventStats: () => request<EventStats>('/api/admin/user-events/stats'),
  trash: () => request<Paged<Article>>('/api/admin/trash'),
  publishNow: (id: string) => request<Article>(API_PATHS.adminArticlePublishNow(id), { method: 'POST' }),
  schedule: (id: string, scheduledAt: string) =>
    request<Article>(API_PATHS.adminArticleSchedule(id), { method: 'POST', body: JSON.stringify({ scheduledAt }) }),
  cancelSchedule: (id: string) =>
    request<Article>(API_PATHS.adminArticleScheduleCancel(id), { method: 'POST' }),
  takedown: (id: string, reason: string) =>
    request<Article>(API_PATHS.adminArticleTakedown(id), { method: 'POST', body: JSON.stringify({ reason }) }),
  trashArticle: (id: string) => request<Article>(API_PATHS.adminArticleTrash(id), { method: 'POST' }),
  restoreArticle: (id: string) => request<Article>(API_PATHS.adminArticleRestore(id), { method: 'POST' }),
  purgeArticle: (id: string) => request<{ deleted: boolean }>(API_PATHS.adminArticlePurge(id), { method: 'POST' }),

  login: (payload: LoginRequest) =>
    request<{ user: AuthUser; token: string }>(API_PATHS.authLogin, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** 音频系统能力状态与 DeepSeek 候选声音分析 */
  audioCapabilities: () => request<AudioCapabilities>('/api/admin/audio/capabilities'),
  voiceRecommend: (id: string) =>
    request<VoiceRecommendation>(`/api/admin/articles/${encodeURIComponent(id)}/voice/recommend`, { method: 'POST' }),
}

export interface AudioCapabilities {
  realTtsConfigured: boolean
  realTtsProvider: string | null
  deepseekConfigured: boolean
  deepseekModel: string | null
  licensedBgmMediaId: string
  licensedBgmUrl: string
  note: string
}

export interface VoiceRecommendation {
  provider: string
  model: string
  kind: string
  candidates: Array<{ rank: number; style: string; suggestedRate: number; pacing: string; reason: string; timbreTag: string }>
  basis: string
  generatedAt: string
}
