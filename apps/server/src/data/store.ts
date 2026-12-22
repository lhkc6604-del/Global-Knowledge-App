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
  isVoiceConsistent,
  type Article,
  type ArticleInput,
  type ArticleQuery,
  type AuditLog,
  type AuthUser,
  type Paged,
  type PublishAction,
  type PublishStatus,
  type SectionMeta,
  type AudioReading,
} from '@gka/shared'
import { AppError, assertAudioPublishable, assertPublishable } from '../validation.js'
import { mockTtsAdapter } from '../services/tts/mockAdapter.js'
import { dbAppendAuditLog, dbListArticles, dbListAuditLogs, dbSaveArticle, openDatabase, type DbHandle } from './db.js'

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
}

interface Persistence {
  loadArticles(): Article[]
  saveArticle(article: Article): void
  loadLogs(): AuditLog[]
  appendLog(log: AuditLog): void
}

function memoryPersistence(): Persistence {
  let articles: Article[] = clone(MOCK_ARTICLES)
  let logs: AuditLog[] = clone(MOCK_AUDIT_LOGS)
  return {
    loadArticles: () => articles,
    saveArticle: (a) => {
      const idx = articles.findIndex((x) => x.id === a.id)
      if (idx >= 0) articles[idx] = clone(a)
      else articles.unshift(clone(a))
    },
    loadLogs: () => logs,
    appendLog: (l) => { logs.unshift(clone(l)) },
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
      loadLogs: () => dbListAuditLogs(db),
      appendLog: (l) => dbAppendAuditLog(db, l),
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
}

export function createStore(options: StoreOptions = {}): Store {
  const syncDelayMs = options.syncDelayMs ?? 60_000
  return buildStore(memoryPersistence(), syncDelayMs)
}

/** 第五阶段：基于本地 SQLite 的持久化 store（决策 E） */
export function createSqliteStore(filePath: string, options: StoreOptions = {}): Store & { close(): void } {
  const { persistence, handle } = sqlitePersistence(filePath)
  const store = buildStore(persistence, options.syncDelayMs ?? 60_000)
  return Object.assign(store, { close: () => handle.close() })
}

function buildStore(p: Persistence, syncDelayMs: number): Store {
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
      return [...MOCK_SECTIONS].sort((a, b) => a.order - b.order)
    },

    /** 公开接口：仅已发布且已同步（决策 C：60 秒延迟后可见），草稿/待审核/已退回/待同步绝不泄漏 */
    listPublic(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const visible = allArticles().filter((a) => a.status === 'published' && a.syncStatus === 'synced')
      const filtered = sortArticles(filterArticles(visible, q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    getPublicById(id: string): Article | undefined {
      return allArticles().find((a) => a.id === id && a.status === 'published' && a.syncStatus === 'synced')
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
        const generated = await mockTtsAdapter.synthesize(article.bodyBlocks)
        article.audioReading = {
          status: 'ready',
          contentHash,
          audioUrl: generated.audioUrl,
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
  }[action]
}
