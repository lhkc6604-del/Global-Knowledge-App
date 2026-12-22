/**
 * 统一数据访问层（第五阶段）。
 * 通过持久化后端注入，同时支持：
 *   - 内存 mock 后端（DATA_SOURCE=mock，测试与无数据库演示）
 *   - 本地 SQLite 后端（DATA_SOURCE=real，H5 与后台共用同一持久化库）
 * 业务规则（发布状态机、音频授权门禁、语音版本一致、一分钟同步）只有一份实现。
 */
import {
  MOCK_ARTICLES,
  MOCK_AUDIT_LOGS,
  MOCK_SECTIONS,
  MOCK_USERS,
  PUBLISH_TRANSITIONS,
  articleContentHash,
  detectAudioFormat,
  isPlayableAudioUrl,
  isVoiceConsistent,
  type Article,
  type ArticleInput,
  type ArticleQuery,
  type AuditLog,
  type AuthUser,
  type MediaAsset,
  type MediaKind,
  type Paged,
  type PublishAction,
  type PublishStatus,
  type SectionMeta,
  type AudioReading,
  type UserEvent,
  type UserEventType,
  type VoiceCacheEntry,
  type VoiceQualityReport,
  type VoiceSettings,
} from '@gka/shared'
import { AppError, assertAudioPublishable, assertPublishable } from '../validation.js'
import { mockTtsAdapter } from '../services/tts/mockAdapter.js'
import { buildLicensedBgmSeed } from '../services/audio/assets.js'
import { recommendVoices } from '../services/ai/deepseek.js'
import {
  DEFAULT_VOICE_SETTINGS,
  dbAppendAuditLog,
  dbDeleteMedia,
  dbGetMedia,
  dbGetVoiceSettings,
  dbInsertEvent,
  dbInsertMedia,
  dbListArticles,
  dbListAuditLogs,
  dbListEvents,
  dbListMedia,
  dbListSections,
  dbSaveArticle,
  dbSaveVoiceSettings,
  dbUpdateSection,
  openDatabase,
  type DbHandle,
  type MediaRow,
} from './db.js'

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function parseQuery(raw: URLSearchParams): ArticleQuery {
  const section = raw.get('section')
  const status = raw.get('status')
  const q = raw.get('q')
  const sort = raw.get('sort')
  const page = Number(raw.get('page') || 1)
  const pageSize = Number(raw.get('pageSize') || 20)
  return {
    section: section && ['world', 'worth', 'behind', 'angle'].includes(section)
      ? (section as ArticleQuery['section'])
      : undefined,
    status: status && ['draft', 'pending_review', 'published', 'rejected'].includes(status)
      ? (status as PublishStatus)
      : undefined,
    q: q ? q.trim() : undefined,
    featured: raw.get('featured') === '1',
    today: raw.get('today') === '1',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: Number.isInteger(pageSize) && pageSize > 0 ? Math.min(pageSize, 100) : 20,
    sort: sort === 'oldest' || sort === 'updated' ? sort : 'newest',
  }
}

function paginate<T>(items: T[], page: number, pageSize: number): Paged<T> {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total, page, pageSize, totalPages }
}

export interface Actor {
  username: string
  displayName: string
  role: 'editor' | 'admin'
}

export interface StoreOptions {
  /** 同步延迟毫秒数（决策 C：默认 60000，即发布后 60 秒对 H5 可见） */
  syncDelayMs?: number
  /** 真实云 TTS 适配器（未配置时回退到占位 TTS，绝不伪造） */
  ttsAdapter?: import('../services/tts/adapter.js').TtsAdapter
  /** DeepSeek 文本分析配置（仅用于候选声音推荐，不提供 TTS） */
  deepseek?: { apiKey: string; baseUrl: string; model: string }
}

function resolveAdapter(options: StoreOptions): import('../services/tts/adapter.js').TtsAdapter {
  return options.ttsAdapter ?? mockTtsAdapter
}

interface Persistence {
  loadArticles(): Article[]
  saveArticle(article: Article): void
  deleteArticle(id: string): void
  loadLogs(): AuditLog[]
  appendLog(log: AuditLog): void
  /* 后台扩展持久化 */
  insertMedia(asset: Omit<MediaAsset, 'url'>, data: Buffer): MediaAsset
  listMedia(articleId?: string, kind?: MediaKind): MediaAsset[]
  getMedia(id: string): MediaRow | undefined
  deleteMedia(id: string): boolean
  insertEvent(event: UserEvent): void
  listEvents(filter: { type?: UserEventType; visitorId?: string; articleId?: string; limit?: number }): UserEvent[]
  listSections(): SectionMeta[]
  updateSection(section: SectionMeta): void
  getVoiceSettings(): VoiceSettings
  saveVoiceSettings(settings: VoiceSettings): void
}

function memoryPersistence(): Persistence {
  let articles: Article[] = clone(MOCK_ARTICLES)
  let logs: AuditLog[] = clone(MOCK_AUDIT_LOGS)
  const bgmSeed = buildLicensedBgmSeed()
  let media: Array<{ asset: Omit<MediaAsset, 'url'>; data: Buffer }> = [bgmSeed]
  let events: UserEvent[] = []
  let sections: SectionMeta[] = clone(MOCK_SECTIONS)
  let voiceSettings: VoiceSettings = { ...DEFAULT_VOICE_SETTINGS }
  return {
    loadArticles: () => articles,
    saveArticle: (a) => {
      const idx = articles.findIndex((x) => x.id === a.id)
      if (idx >= 0) articles[idx] = clone(a)
      else articles.unshift(clone(a))
    },
    deleteArticle: (id) => { articles = articles.filter((x) => x.id !== id) },
    loadLogs: () => logs,
    appendLog: (l) => { logs.unshift(clone(l)) },
    insertMedia: (asset, data) => {
      media.unshift({ asset: clone(asset), data })
      return { ...clone(asset), url: `/api/media/${encodeURIComponent(asset.id)}/file` }
    },
    listMedia: (articleId, kind) => media
      .filter((m) => (!articleId || m.asset.articleId === articleId) && (!kind || m.asset.kind === kind))
      .map((m) => ({ ...clone(m.asset), url: `/api/media/${encodeURIComponent(m.asset.id)}/file` })),
    getMedia: (id) => {
      const m = media.find((x) => x.asset.id === id)
      if (!m) return undefined
      const asset = { ...clone(m.asset), url: `/api/media/${encodeURIComponent(id)}/file` }
      return { asset, data: Buffer.from(m.data) }
    },
    deleteMedia: (id) => {
      const before = media.length
      media = media.filter((m) => m.asset.id !== id)
      return media.length < before
    },
    insertEvent: (e) => { events.unshift(clone(e)) },
    listEvents: (filter) => events.filter((e) =>
      (!filter.type || e.type === filter.type)
      && (!filter.visitorId || e.visitorId === filter.visitorId)
      && (!filter.articleId || e.articleId === filter.articleId),
    ).slice(0, filter.limit || 200),
    listSections: () => clone(sections).sort((a, b) => a.order - b.order),
    updateSection: (s) => { sections = sections.map((x) => x.key === s.key ? clone(s) : x) },
    getVoiceSettings: () => clone(voiceSettings),
    saveVoiceSettings: (v) => { voiceSettings = clone(v) },
  }
}

function sqlitePersistence(filePath: string): { persistence: Persistence; handle: DbHandle } {
  const handle = openDatabase(filePath)
  const { db } = handle
  return {
    handle,
    persistence: {
      loadArticles: () => dbListArticles(db),
      saveArticle: (a) => dbSaveArticle(db, a),
      deleteArticle: (id) => { db.prepare('DELETE FROM articles WHERE id = ?').run(id) },
      loadLogs: () => dbListAuditLogs(db),
      appendLog: (l) => dbAppendAuditLog(db, l),
      insertMedia: (asset, data) => dbInsertMedia(db, asset, data),
      listMedia: (articleId, kind) => dbListMedia(db, articleId, kind),
      getMedia: (id) => dbGetMedia(db, id),
      deleteMedia: (id) => dbDeleteMedia(db, id),
      insertEvent: (e) => dbInsertEvent(db, e),
      listEvents: (filter) => dbListEvents(db, filter),
      listSections: () => dbListSections(db),
      updateSection: (s) => dbUpdateSection(db, s),
      getVoiceSettings: () => dbGetVoiceSettings(db),
      saveVoiceSettings: (v) => dbSaveVoiceSettings(db, v),
    },
  }
}

export interface Store {
  listSections(): SectionMeta[]
  listPublic(params: URLSearchParams): Paged<Article>
  getPublicById(id: string): Article | undefined
  listAdmin(params: URLSearchParams): Paged<Article>
  getAdminById(id: string): Article | undefined
  create(input: ArticleInput, actor: Actor): Article
  update(id: string, input: ArticleInput, actor: Actor): Article
  transition(id: string, action: PublishAction, actor: Actor, reason?: string): Article
  generateVoice(id: string, actor: Actor): Promise<AudioReading>
  getVoice(id: string): AudioReading | undefined
  getSync(id: string): { syncStatus: Article['syncStatus']; syncAt?: string; consistent: boolean } | undefined
  syncTick(actor?: Actor): number
  runSync(id: string, actor: Actor): Article
  listAuditLogs(params: URLSearchParams): Paged<AuditLog>
  overview(): {
    articleCount: number
    publishedCount: number
    pendingReviewCount: number
    draftCount: number
    rejectedCount: number
    sectionCount: number
    recentArticles: Array<{ id: string; title: string; section: Article['section']; status: PublishStatus }>
    recentLogs: AuditLog[]
  }
  findUser(username: string, password: string): AuthUser | undefined

  /* ===== 后台管理系统扩展接口 ===== */
  listTrash(params: URLSearchParams): Paged<Article>
  publishNow(id: string, actor: Actor): Article
  schedule(id: string, scheduledAt: string, actor: Actor): Article
  cancelSchedule(id: string, actor: Actor): Article
  scheduleTick(): number
  takedown(id: string, actor: Actor, reason: string): Article
  trash(id: string, actor: Actor): Article
  restore(id: string, actor: Actor): Article
  purge(id: string, actor: Actor): void
  uploadMedia(input: {
    articleId: string
    kind: MediaKind
    filename: string
    mimeType: string
    sizeBytes: number
    alt?: string
    caption?: string
    sourceNote?: string
    data: Buffer
  }, actor: Actor): MediaAsset
  listMedia(articleId?: string, kind?: MediaKind): MediaAsset[]
  getMedia(id: string): MediaRow | undefined
  deleteMedia(id: string, actor: Actor): boolean
  recordEvent(input: {
    visitorId: string
    type: UserEventType
    articleId: string
    meta?: UserEvent['meta']
  }): UserEvent
  listEvents(filter: { type?: UserEventType; visitorId?: string; articleId?: string; limit?: number }): UserEvent[]
  eventStats(): {
    total: number
    favorites: number
    shares: number
    reads: number
    visitors: number
    topArticles: Array<{ articleId: string; title: string; favorites: number; shares: number; reads: number }>
  }
  updateSection(section: SectionMeta, actor: Actor): SectionMeta
  getVoiceSettings(): VoiceSettings
  saveVoiceSettings(settings: VoiceSettings, actor: Actor): VoiceSettings
  voiceQuality(id: string): VoiceQualityReport
  /** 真实 DeepSeek 文本分析：推荐三个候选声音（非语音合成） */
  recommendVoices(id: string): Promise<import('../services/ai/deepseek.js').VoiceRecommendation>
  listVoiceCache(): VoiceCacheEntry[]
  clearVoiceCache(articleId?: string): number
  adminMetrics(): {
    mediaCount: number
    eventCount: number
    voiceReadyCount: number
    voiceStaleCount: number
    scheduledCount: number
    trashCount: number
    sectionCount: number
  }
}

export function createStore(options: StoreOptions = {}): Store {
  const syncDelayMs = options.syncDelayMs ?? 60_000
  return buildStore(memoryPersistence(), syncDelayMs, options)
}

/** 第五阶段：基于本地 SQLite 的持久化 store（决策 E） */
export function createSqliteStore(filePath: string, options: StoreOptions = {}): Store & { close(): void } {
  const { persistence, handle } = sqlitePersistence(filePath)
  const store = buildStore(persistence, options.syncDelayMs ?? 60_000, options)
  return Object.assign(store, { close: () => handle.close() })
}

function buildStore(p: Persistence, syncDelayMs: number, options: StoreOptions = {}): Store {
  const ttsAdapter = resolveAdapter(options)
  let seq = 1
  const nextId = (): string => `art-${Date.now().toString(36)}-${(seq++).toString(36)}`
  const nextLogId = (): string => `log-${Date.now().toString(36)}-${(seq++).toString(36)}`

  const allArticles = (): Article[] => p.loadArticles()
  const allLogs = (): AuditLog[] => p.loadLogs()

  function log(actor: Actor, action: PublishAction, article: Article, detail?: string): void {
    p.appendLog({
      id: nextLogId(),
      timestamp: new Date().toISOString(),
      actor: actor.displayName,
      actorRole: actor.role,
      action,
      articleId: article.id,
      articleTitle: article.title,
      ...(detail ? { detail } : {}),
    })
  }

  function sortArticles(list: Article[], sort: ArticleQuery['sort']): Article[] {
    const key = (a: Article) =>
      sort === 'updated' ? a.updatedAt : sort === 'oldest' ? a.createdAt : (a.publishedAt || a.createdAt)
    return [...list].sort((a, b) => (sort === 'oldest' ? key(a).localeCompare(key(b)) : key(b).localeCompare(key(a))))
  }

  function filterArticles(list: Article[], q: ArticleQuery): Article[] {
    const keyword = q.q?.toLowerCase()
    return list.filter((a) => {
      if (q.section && a.section !== q.section) return false
      if (q.status && a.status !== q.status) return false
      if (q.featured && !a.isFeatured) return false
      if (q.today && !a.isTodayBrief) return false
      if (keyword) {
        const previewText = a.previewSegments.map((s) => (s.type === 'text' ? s.text : s.caption || s.alt || '')).join(' ')
        const sourceText = a.sources.map((s) => `${s.label} ${s.note || ''}`).join(' ')
        const hay = [a.title, a.summary, a.content, previewText, sourceText, ...a.tags, a.source].join(' ').toLowerCase()
        if (!hay.includes(keyword)) return false
      }
      return true
    })
  }

  /** 正文变更：重算 contentHash，并使旧语音版本失效（决策 B/C） */
  function applyContentChange(article: Article): void {
    const nextHash = articleContentHash(article)
    if (nextHash !== article.contentHash) {
      article.contentHash = nextHash
      article.audioReading = {
        status: 'stale',
        contentHash: nextHash,
        segments: [],
        version: (article.audioReading?.version || 0) + 1,
        errorMessage: undefined,
        updatedAt: new Date().toISOString(),
      }
      article.syncStatus = 'blocked'
    }
  }

  return {
    listSections(): SectionMeta[] {
      return p.listSections()
    },

    /** 公开接口：仅已发布且已同步（决策 C：60 秒延迟后可见），草稿/待审核/已退回/待同步/回收站/下架绝不泄漏 */
    listPublic(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const visible = allArticles().filter((a) => a.status === 'published' && a.syncStatus === 'synced' && !a.inTrash)
      const filtered = sortArticles(filterArticles(visible, q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    getPublicById(id: string): Article | undefined {
      return allArticles().find((a) => a.id === id && a.status === 'published' && a.syncStatus === 'synced' && !a.inTrash)
    },

    /** 管理端接口：可查全部状态，支持筛选/搜索/分页/排序 */
    listAdmin(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const filtered = sortArticles(filterArticles(allArticles(), q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    getAdminById(id: string): Article | undefined {
      return allArticles().find((a) => a.id === id)
    },

    create(input: ArticleInput, actor: Actor): Article {
      const now = new Date().toISOString()
      const audioReading: AudioReading = {
        status: 'none', contentHash: '', segments: [], version: 0, updatedAt: now,
      }
      const article: Article = {
        id: nextId(),
        ...input,
        accent: input.accent || '#8c3b2b',
        source: input.sourceInfo.name,
        contentHash: '',
        audioReading,
        syncStatus: 'blocked',
        status: 'draft',
        createdAt: now,
        updatedAt: now,
        createdBy: actor.displayName,
        updatedBy: actor.displayName,
      }
      applyContentChange(article)
      p.saveArticle(article)
      log(actor, 'create', article, '新建草稿')
      return article
    },

    update(id: string, input: ArticleInput, actor: Actor): Article {
      const existing = allArticles().find((a) => a.id === id)
      if (!existing) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const now = new Date().toISOString()
      Object.assign(existing, {
        ...input,
        source: input.sourceInfo.name,
        updatedAt: now,
        updatedBy: actor.displayName,
        ...(existing.status === 'rejected' ? { rejectReason: undefined } : {}),
      })
      applyContentChange(existing)
      p.saveArticle(existing)
      log(actor, 'update', existing, '编辑文章内容')
      return existing
    },

    transition(id: string, action: PublishAction, actor: Actor, reason?: string): Article {
      const article = allArticles().find((a) => a.id === id)
      if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const nextStatus = PUBLISH_TRANSITIONS[article.status][action]
      if (!nextStatus) {
        throw new AppError(409, 'INVALID_TRANSITION', `当前状态「${article.status}」不允许执行「${action}」`)
      }
      if (action === 'reject' && !reason) {
        throw new AppError(400, 'REASON_REQUIRED', '退回必须填写原因')
      }
      // 发布门禁（决策 B/C）：展示形式内容完整 + AI 语音就绪且版本一致 + 背景音乐授权
      if (action === 'approve') assertPublishable(article)
      const now = new Date()
      const nowIso = now.toISOString()
      article.status = nextStatus
      article.updatedAt = nowIso
      article.updatedBy = actor.displayName
      if (action === 'approve') {
        article.publishedAt = nowIso
        if (syncDelayMs <= 0) {
          article.syncStatus = 'synced'
          article.syncAt = nowIso
        } else {
          article.syncStatus = 'pending'
          article.syncAt = new Date(now.getTime() + syncDelayMs).toISOString()
        }
      }
      if (action === 'withdraw') {
        article.publishedAt = undefined
        article.syncStatus = 'blocked'
        article.syncAt = undefined
      }
      if (action === 'reject') article.rejectReason = reason
      if (action === 'submit' || action === 'approve') article.rejectReason = undefined
      p.saveArticle(article)
      log(actor, action, article, reason || actionLabel(action))
      return article
    },

    /** 第五阶段：按当前正文版本生成/重建语音，并校验一致 */
    async generateVoice(id: string, actor: Actor): Promise<AudioReading> {
      const article = allArticles().find((a) => a.id === id)
      if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (!article.bodyBlocks.length) throw new AppError(400, 'VALIDATION_ERROR', '正文为空，无法生成语音')
      const contentHash = articleContentHash(article)
      article.contentHash = contentHash
      article.audioReading = {
        status: 'generating', contentHash, segments: [],
        version: (article.audioReading?.version || 0) + 1, updatedAt: new Date().toISOString(),
      }
      p.saveArticle(article)
      try {
        const generated = await ttsAdapter.synthesize(article.bodyBlocks)
        let audioUrl = generated.audioUrl
        // 真实云 TTS 返回音频字节：落盘为站内媒体资产并给出真实可播放 URL
        if (generated.audioBytes) {
          const voiceId = `voice-${id}-v${article.audioReading.version}-${Date.now().toString(36)}`
          const asset = p.insertMedia({
            id: voiceId,
            articleId: id,
            kind: 'audio',
            filename: `${voiceId}.mp3`,
            mimeType: generated.mimeType || 'audio/mpeg',
            sizeBytes: generated.audioBytes.length,
            alt: `${article.title} 的 AI 朗读音频`,
            caption: `真实云 TTS 生成（${generated.provider || ttsAdapter.name}），正文版本 ${contentHash}`,
            sourceNote: `真实云 TTS 官方授权音色生成，服务商 ${generated.provider || ttsAdapter.name}`,
            createdAt: new Date().toISOString(),
            createdBy: 'system',
          }, generated.audioBytes)
          audioUrl = asset.url
        }
        article.audioReading = {
          status: 'ready',
          contentHash,
          audioUrl,
          segments: generated.segments,
          durationMs: generated.durationMs,
          version: article.audioReading.version,
          updatedAt: new Date().toISOString(),
        }
        if (article.status === 'published') article.syncStatus = 'pending'
        else article.syncStatus = 'blocked'
        p.saveArticle(article)
        log(actor, 'voice_generate', article, '生成语音并与正文版本校验一致')
        return article.audioReading
      } catch (e) {
        article.audioReading = {
          status: 'failed', contentHash, segments: [],
          version: article.audioReading.version,
          errorMessage: String(e),
          updatedAt: new Date().toISOString(),
        }
        article.syncStatus = 'blocked'
        p.saveArticle(article)
        return article.audioReading
      }
    },

    getVoice(id: string): AudioReading | undefined {
      return allArticles().find((a) => a.id === id)?.audioReading
    },

    getSync(id: string) {
      const a = allArticles().find((x) => x.id === id)
      if (!a) return undefined
      return { syncStatus: a.syncStatus, syncAt: a.syncAt, consistent: isVoiceConsistent(a) }
    },

    /** 一分钟同步到期处理：将到期且版本一致的 pending 文章置为 synced */
    syncTick(actor: Actor = { username: 'system', displayName: '同步任务', role: 'admin' }): number {
      const now = Date.now()
      let count = 0
      for (const article of allArticles()) {
        if (article.status !== 'published' || article.syncStatus !== 'pending') continue
        if (!isVoiceConsistent(article)) {
          article.syncStatus = 'blocked'
          p.saveArticle(article)
          log(actor, 'sync', article, '同步阻断：语音与正文版本不一致')
          continue
        }
        const due = article.syncAt ? Date.parse(article.syncAt) <= now : true
        if (due) {
          article.syncStatus = 'synced'
          article.syncAt = new Date().toISOString()
          p.saveArticle(article)
          log(actor, 'sync', article, '60 秒同步完成，对 H5 可见')
          count++
        }
      }
      return count
    },

    /** 管理端手动触发同步（仅版本一致且已发布才允许） */
    runSync(id: string, actor: Actor): Article {
      const article = allArticles().find((a) => a.id === id)
      if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (article.status !== 'published') throw new AppError(409, 'VOICE_NOT_READY', '仅已发布文章可同步')
      if (!isVoiceConsistent(article)) {
        article.syncStatus = 'blocked'
        p.saveArticle(article)
        throw new AppError(409, 'VOICE_NOT_READY', '语音未就绪或版本与正文不一致，禁止同步')
      }
      article.syncStatus = 'synced'
      article.syncAt = new Date().toISOString()
      p.saveArticle(article)
      log(actor, 'sync', article, '手动同步完成')
      return article
    },

    listAuditLogs(params: URLSearchParams): Paged<AuditLog> {
      const q = parseQuery(params)
      return paginate(allLogs(), q.page!, q.pageSize!)
    },

    overview() {
      const count = (s: PublishStatus) => allArticles().filter((a) => a.status === s).length
      return {
        articleCount: allArticles().length,
        publishedCount: count('published'),
        pendingReviewCount: count('pending_review'),
        draftCount: count('draft'),
        rejectedCount: count('rejected'),
        sectionCount: MOCK_SECTIONS.length,
        recentArticles: sortArticles(allArticles(), 'updated')
          .slice(0, 5)
          .map((a) => ({ id: a.id, title: a.title, section: a.section, status: a.status })),
        recentLogs: allLogs().slice(0, 8),
      }
    },

    findUser(username: string, password: string): AuthUser | undefined {
      if (password !== 'change-me') return undefined
      return MOCK_USERS.find((u) => u.username === username)
    },

    /* ===== 后台管理系统扩展实现 ===== */

    listTrash(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const filtered = sortArticles(filterArticles(allArticles().filter((a) => a.inTrash), q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    /** 立即发布（免审核直达发布态，仍严格走发布门禁与 60 秒同步机制） */
    publishNow(id: string, actor: Actor): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (a.inTrash) throw new AppError(409, 'INVALID_TRANSITION', '回收站文章须先恢复')
      if (a.status === 'published') throw new AppError(409, 'INVALID_TRANSITION', '文章已发布')
      assertPublishable(a)
      const now = new Date()
      const nowIso = now.toISOString()
      a.status = 'published'
      a.publishedAt = nowIso
      a.updatedAt = nowIso
      a.updatedBy = actor.displayName
      a.scheduledAt = undefined
      a.rejectReason = undefined
      a.syncStatus = syncDelayMs <= 0 ? 'synced' : 'pending'
      a.syncAt = syncDelayMs <= 0 ? nowIso : new Date(now.getTime() + syncDelayMs).toISOString()
      p.saveArticle(a)
      log(actor, 'publish_now', a, '后台立即发布（免审核，仍执行门禁与 60 秒同步）')
      return a
    },

    schedule(id: string, scheduledAt: string, actor: Actor): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (a.inTrash) throw new AppError(409, 'INVALID_TRANSITION', '回收站文章须先恢复')
      if (a.status === 'published') throw new AppError(409, 'INVALID_TRANSITION', '已发布文章不可再设定时发布')
      const when = Date.parse(scheduledAt)
      if (!Number.isFinite(when) || when <= Date.now()) {
        throw new AppError(400, 'VALIDATION_ERROR', '定时发布时间须为未来时间')
      }
      a.scheduledAt = new Date(when).toISOString()
      a.updatedAt = new Date().toISOString()
      a.updatedBy = actor.displayName
      p.saveArticle(a)
      log(actor, 'schedule', a, `定时发布：${a.scheduledAt}`)
      return a
    },

    cancelSchedule(id: string, actor: Actor): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      a.scheduledAt = undefined
      a.updatedAt = new Date().toISOString()
      a.updatedBy = actor.displayName
      p.saveArticle(a)
      log(actor, 'schedule_cancel', a, '取消定时发布')
      return a
    },

    /** 定时发布到期扫描：到期文章须通过同一发布门禁才发布，不绕过规则 */
    scheduleTick(): number {
      const now = Date.now()
      let count = 0
      const actor: Actor = { username: 'system', displayName: '定时发布任务', role: 'admin' }
      for (const a of allArticles()) {
        if (!a.scheduledAt || a.inTrash || a.status === 'published') continue
        if (Date.parse(a.scheduledAt) > now) continue
        const scheduledIso = a.scheduledAt
        try {
          assertPublishable(a)
          const nowIso = new Date().toISOString()
          a.status = 'published'
          a.publishedAt = nowIso
          a.updatedAt = nowIso
          a.updatedBy = actor.displayName
          a.scheduledAt = undefined
          a.rejectReason = undefined
          a.syncStatus = syncDelayMs <= 0 ? 'synced' : 'pending'
          a.syncAt = syncDelayMs <= 0 ? nowIso : new Date(now + syncDelayMs).toISOString()
          p.saveArticle(a)
          log(actor, 'publish_now', a, `定时发布到期自动发布（原定 ${scheduledIso}）`)
          count++
        } catch (e) {
          a.scheduledAt = undefined
          p.saveArticle(a)
          log(actor, 'schedule_cancel', a, `定时发布门禁未通过，已取消：${e instanceof Error ? e.message : String(e)}`)
        }
      }
      return count
    },

    /** 紧急下架：立即从 H5 公开端移除，回到草稿并记录原因 */
    takedown(id: string, actor: Actor, reason: string): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (a.status !== 'published') throw new AppError(409, 'INVALID_TRANSITION', '仅已发布文章可紧急下架')
      if (!reason || reason.trim().length < 2) throw new AppError(400, 'REASON_REQUIRED', '紧急下架必须填写原因')
      a.status = 'draft'
      a.publishedAt = undefined
      a.takedownAt = new Date().toISOString()
      a.syncStatus = 'blocked'
      a.syncAt = undefined
      a.updatedAt = a.takedownAt
      a.updatedBy = actor.displayName
      p.saveArticle(a)
      log(actor, 'takedown', a, `紧急下架：${reason.trim()}`)
      return a
    },

    trash(id: string, actor: Actor): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (a.status === 'published') {
        a.status = 'draft'
        a.publishedAt = undefined
        a.syncStatus = 'blocked'
        a.syncAt = undefined
      }
      a.inTrash = true
      a.updatedAt = new Date().toISOString()
      a.updatedBy = actor.displayName
      p.saveArticle(a)
      log(actor, 'trash', a, '移入回收站')
      return a
    },

    restore(id: string, actor: Actor): Article {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      a.inTrash = false
      a.updatedAt = new Date().toISOString()
      a.updatedBy = actor.displayName
      p.saveArticle(a)
      log(actor, 'restore', a, '从回收站恢复')
      return a
    },

    purge(id: string, actor: Actor): void {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      if (!a.inTrash) throw new AppError(409, 'INVALID_TRANSITION', '仅回收站文章可彻底删除')
      p.deleteArticle(id)
      for (const m of p.listMedia(id)) p.deleteMedia(m.id)
      log(actor, 'purge', a, '彻底删除文章及其媒体资源')
    },

    uploadMedia(input, actor: Actor): MediaAsset {
      if (!allArticles().some((a) => a.id === input.articleId)) {
        throw new AppError(404, 'NOT_FOUND', '关联文章不存在，请先创建文章草稿')
      }
      const allowed: Record<string, string[]> = {
        image: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
        chart: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
        audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/flac'],
      }
      if (!allowed[input.kind]?.includes(input.mimeType)) {
        throw new AppError(400, 'VALIDATION_ERROR', `不支持的${input.kind === 'chart' ? '图表' : input.kind === 'audio' ? '音频' : '图片'}格式：${input.mimeType}`)
      }
      // 真实音频须通过文件头校验，严禁空文件/文本/占位内容冒充音频
      if (input.kind === 'audio' && !detectAudioFormat(input.data)) {
        throw new AppError(400, 'INVALID_AUDIO_FILE', '文件内容不是合法音频（需真实 MP3/WAV/OGG/M4A/FLAC 文件头）')
      }
      if (input.kind === 'chart' && !input.sourceNote?.trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', '信息图表图片须填写数据来源说明')
      }
      if (input.kind === 'audio' && !input.sourceNote?.trim()) {
        throw new AppError(422, 'AUDIO_LICENSE_REQUIRED', '上传音频须填写来源与授权说明')
      }
      const id = `media-${Date.now().toString(36)}-${(seq++).toString(36)}`
      const asset = p.insertMedia({
        id,
        articleId: input.articleId,
        kind: input.kind,
        filename: input.filename,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        ...(input.alt ? { alt: input.alt } : {}),
        ...(input.caption ? { caption: input.caption } : {}),
        ...(input.sourceNote ? { sourceNote: input.sourceNote } : {}),
        createdAt: new Date().toISOString(),
        createdBy: actor.displayName,
      }, input.data)
      const related = allArticles().find((a) => a.id === input.articleId)!
      const kindLabel = input.kind === 'chart' ? '信息图表图片' : input.kind === 'audio' ? '音频' : '图片'
      log(actor, 'update', related, `上传${kindLabel}：${input.filename}`)
      return asset
    },

    listMedia: (articleId, kind) => p.listMedia(articleId, kind),
    getMedia: (id) => p.getMedia(id),
    deleteMedia(id, actor: Actor): boolean {
      const row = p.getMedia(id)
      if (!row) return false
      const ok = p.deleteMedia(id)
      if (ok) {
        const related = allArticles().find((a) => a.id === row.asset.articleId)
        if (related) log(actor, 'update', related, `删除媒体资源：${row.asset.filename}`)
      }
      return ok
    },

    recordEvent(input): UserEvent {
      const a = allArticles().find((x) => x.id === input.articleId)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const event: UserEvent = {
        id: `evt-${Date.now().toString(36)}-${(seq++).toString(36)}`,
        visitorId: input.visitorId,
        type: input.type,
        articleId: input.articleId,
        articleTitle: a.title,
        timestamp: new Date().toISOString(),
        ...(input.meta ? { meta: input.meta } : {}),
      }
      p.insertEvent(event)
      return event
    },

    listEvents: (filter) => p.listEvents(filter),
    eventStats() {
      const events = p.listEvents({ limit: 1000 })
      const articles = allArticles()
      const titleOf = (id: string) => articles.find((a) => a.id === id)?.title || id
      const byArticle = new Map<string, { articleId: string; title: string; favorites: number; shares: number; reads: number }>()
      let favorites = 0, shares = 0, reads = 0
      const visitors = new Set<string>()
      // 按时间正序累计，确保「收藏 → 取消收藏」净值为 0
      for (const e of [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
        visitors.add(e.visitorId)
        const row = byArticle.get(e.articleId) || { articleId: e.articleId, title: titleOf(e.articleId), favorites: 0, shares: 0, reads: 0 }
        if (e.type === 'favorite') { favorites++; row.favorites++ }
        else if (e.type === 'unfavorite') { favorites = Math.max(0, favorites - 1); row.favorites = Math.max(0, row.favorites - 1) }
        else if (e.type === 'share') { shares++; row.shares++ }
        else if (e.type === 'read') { reads++; row.reads++ }
        byArticle.set(e.articleId, row)
      }
      return {
        total: events.length,
        favorites,
        shares,
        reads,
        visitors: visitors.size,
        topArticles: [...byArticle.values()].sort((a, b) => (b.reads + b.favorites + b.shares) - (a.reads + a.favorites + a.shares)).slice(0, 10),
      }
    },

    updateSection(section, actor: Actor): SectionMeta {
      const exists = p.listSections().find((s) => s.key === section.key)
      if (!exists) throw new AppError(404, 'NOT_FOUND', '板块不存在')
      const next: SectionMeta = {
        key: section.key,
        title: section.title?.trim() || exists.title,
        subtitle: section.subtitle?.trim() || exists.subtitle,
        order: Number.isInteger(section.order) ? section.order : exists.order,
      }
      p.updateSection(next)
      log(actor, 'update', { id: 'section', title: `板块配置：${next.title}` } as Article, '更新板块配置')
      return next
    },

    getVoiceSettings: () => p.getVoiceSettings(),
    saveVoiceSettings(settings, actor: Actor): VoiceSettings {
      const rate = Number(settings.rate)
      const pitch = Number(settings.pitch)
      const volume = Number(settings.volume)
      if (!Number.isFinite(rate) || rate < 0.5 || rate > 2) throw new AppError(400, 'VALIDATION_ERROR', '语速需在 0.5~2.0 之间')
      if (!Number.isFinite(pitch) || pitch < -1 || pitch > 1) throw new AppError(400, 'VALIDATION_ERROR', '音调需在 -1~1 之间')
      if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new AppError(400, 'VALIDATION_ERROR', '音量需在 0~1 之间')
      if (!['mp3', 'wav'].includes(settings.format)) throw new AppError(400, 'VALIDATION_ERROR', '输出格式仅支持 mp3/wav')
      const next: VoiceSettings = {
        voiceId: String(settings.voiceId || 'placeholder-neutral').slice(0, 60),
        rate, pitch, volume, format: settings.format,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.displayName,
      }
      p.saveVoiceSettings(next)
      return next
    },

    /** 质量检测：校验语音就绪、版本一致、分段与时间轴完整 */
    voiceQuality(id: string): VoiceQualityReport {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const v = a.audioReading
      const checks: VoiceQualityReport['checks'] = [
        { name: '语音状态就绪', passed: v?.status === 'ready', detail: `当前状态：${v?.status || 'none'}` },
        { name: '正文版本一致', passed: v?.contentHash === a.contentHash && Boolean(a.contentHash), detail: `语音 ${v?.contentHash || '空'} / 正文 ${a.contentHash || '空'}` },
        { name: '朗读分段完整', passed: (v?.segments?.length || 0) > 0, detail: `${v?.segments?.length || 0} 个分段` },
        { name: '时间轴递增', passed: (v?.segments || []).every((s, i, arr) => s.startMs >= 0 && s.endMs > s.startMs && (i === 0 || s.startMs >= arr[i - 1].startMs)), detail: '校验 startMs / endMs' },
        { name: '朗读文本非空', passed: (v?.segments || []).every((s) => s.text.trim().length > 0), detail: '每段均须含朗读文本' },
        {
          name: '音频资源地址',
          passed: Boolean(v?.audioUrl),
          detail: v?.audioUrl
            ? (isPlayableAudioUrl(v.audioUrl) ? v.audioUrl : `占位地址（不可真实播放）：${v.audioUrl}`)
            : '无（未生成语音）',
        },
      ]
      return {
        articleId: id,
        status: v?.status || 'none',
        // 兼容决策 D 的元数据质检契约；真实音频是否已生成由 realAudioReady 如实披露
        passed: checks.every((c) => c.passed),
        realAudioReady: isPlayableAudioUrl(v?.audioUrl),
        checks,
        checkedAt: new Date().toISOString(),
      }
    },

    async recommendVoices(id: string) {
      const a = allArticles().find((x) => x.id === id)
      if (!a) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const ds = options.deepseek
      if (!ds?.apiKey) throw new AppError(503, 'TTS_UNAVAILABLE', 'DeepSeek 密钥未配置，无法执行真实文章分析')
      try {
        return await recommendVoices({
          apiKey: ds.apiKey,
          baseUrl: ds.baseUrl,
          model: ds.model,
          title: a.title,
          summary: a.summary,
          bodyBlocks: a.bodyBlocks,
        })
      } catch (e) {
        throw new AppError(502, 'TTS_UNAVAILABLE', `DeepSeek 文章分析失败：${String(e)}`)
      }
    },

    listVoiceCache(): VoiceCacheEntry[] {
      return allArticles().map((a) => ({
        articleId: a.id,
        title: a.title,
        status: a.audioReading?.status || 'none',
        contentHash: a.audioReading?.contentHash || '',
        version: a.audioReading?.version || 0,
        segmentCount: a.audioReading?.segments?.length || 0,
        durationMs: a.audioReading?.durationMs,
        audioUrl: a.audioReading?.audioUrl,
        consistent: isVoiceConsistent(a),
        updatedAt: a.audioReading?.updatedAt,
      }))
    },

    /** 清理语音缓存：将目标文章的语音置为 none；正文锁不变，须重新生成后才可发布 */
    clearVoiceCache(articleId?: string): number {
      let count = 0
      for (const a of allArticles()) {
        if (articleId && a.id !== articleId) continue
        if (!a.audioReading || a.audioReading.status === 'none') continue
        a.audioReading = {
          status: 'none', contentHash: a.contentHash, segments: [],
          version: (a.audioReading.version || 0) + 1, updatedAt: new Date().toISOString(),
        }
        a.syncStatus = 'blocked'
        p.saveArticle(a)
        count++
      }
      return count
    },

    adminMetrics() {
      const list = allArticles()
      return {
        mediaCount: p.listMedia().length,
        eventCount: p.listEvents({ limit: 1000 }).length,
        voiceReadyCount: list.filter((a) => a.audioReading?.status === 'ready').length,
        voiceStaleCount: list.filter((a) => a.audioReading?.status === 'stale' || a.audioReading?.status === 'none').length,
        scheduledCount: list.filter((a) => Boolean(a.scheduledAt) && !a.inTrash).length,
        trashCount: list.filter((a) => a.inTrash).length,
        sectionCount: p.listSections().length,
      }
    },
  }
}

function actionLabel(action: PublishAction): string {
  return {
    create: '新建',
    update: '编辑',
    submit: '提交审核',
    approve: '审核通过并发布',
    reject: '退回',
    withdraw: '撤回为草稿',
    voice_generate: '生成语音',
    sync: '同步',
    publish_now: '立即发布',
    schedule: '定时发布',
    schedule_cancel: '取消定时发布',
    takedown: '紧急下架',
    trash: '移入回收站',
    restore: '从回收站恢复',
    purge: '彻底删除',
    voice_config: '语音配置',
  }[action]
}
