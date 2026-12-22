/**
 * 显式标注的 mock 内存数据层（Issue #4）。
 * 进程内保存文章与审计日志；重启后恢复为 @gka/shared 的 MOCK_* 初始数据。
 * 接入真实数据库时替换本模块实现即可，响应 meta.source 随 DATA_SOURCE 变化，绝不伪装真实数据。
 */
import {
  MOCK_ARTICLES,
  MOCK_AUDIT_LOGS,
  MOCK_SECTIONS,
  MOCK_USERS,
  PUBLISH_TRANSITIONS,
  type Article,
  type ArticleInput,
  type ArticleQuery,
  type AuditLog,
  type Paged,
  type PublishAction,
  type PublishStatus,
  type SectionMeta,
  type AuthUser,
} from '@gka/shared'
import { AppError } from '../validation.js'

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

export function createStore() {
  let articles: Article[] = clone(MOCK_ARTICLES)
  let logs: AuditLog[] = clone(MOCK_AUDIT_LOGS)
  let seq = 1

  const nextId = (): string => `art-${Date.now().toString(36)}-${(seq++).toString(36)}`
  const nextLogId = (): string => `log-${Date.now().toString(36)}-${(seq++).toString(36)}`

  function appendLog(actor: Actor, action: PublishAction, article: Article, detail?: string): void {
    logs.unshift({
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
        const hay = [a.title, a.summary, a.content, ...a.tags, a.author, a.source].join(' ').toLowerCase()
        if (!hay.includes(keyword)) return false
      }
      return true
    })
  }

  return {
    listSections(): SectionMeta[] {
      return [...MOCK_SECTIONS].sort((a, b) => a.order - b.order)
    },

    /** 公开接口：仅已发布内容，绝不让草稿/待审核/已退回泄漏 */
    listPublic(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const published = articles.filter((a) => a.status === 'published')
      const filtered = sortArticles(filterArticles(published, q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    getPublicById(id: string): Article | undefined {
      return articles.find((a) => a.id === id && a.status === 'published')
    },

    getRelated(id: string, limit = 3): Article[] {
      const current = articles.find((a) => a.id === id && a.status === 'published')
      if (!current) return []
      const others = articles.filter((a) => a.status === 'published' && a.id !== id)
      const sameSection = others.filter((a) => a.section === current.section)
      const rest = others.filter((a) => a.section !== current.section)
      return [...sameSection, ...rest].slice(0, limit)
    },

    /** 管理端接口：可查全部状态，支持筛选/搜索/分页/排序 */
    listAdmin(params: URLSearchParams): Paged<Article> {
      const q = parseQuery(params)
      const filtered = sortArticles(filterArticles(articles, q), q.sort)
      return paginate(filtered, q.page!, q.pageSize!)
    },

    getAdminById(id: string): Article | undefined {
      return articles.find((a) => a.id === id)
    },

    create(input: ArticleInput, actor: Actor): Article {
      const now = new Date().toISOString()
      const article: Article = {
        id: nextId(),
        ...input,
        accent: input.accent || '#8c3b2b',
        source: input.sourceInfo.name,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
        createdBy: actor.displayName,
        updatedBy: actor.displayName,
      }
      articles.unshift(article)
      appendLog(actor, 'create', article, '新建草稿')
      return article
    },

    update(id: string, input: ArticleInput, actor: Actor): Article {
      const existing = articles.find((a) => a.id === id)
      if (!existing) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const now = new Date().toISOString()
      Object.assign(existing, {
        ...input,
        source: input.sourceInfo.name,
        updatedAt: now,
        updatedBy: actor.displayName,
        ...(existing.status === 'rejected' ? { rejectReason: undefined } : {}),
      })
      appendLog(actor, 'update', existing, '编辑文章内容')
      return existing
    },

    transition(id: string, action: PublishAction, actor: Actor, reason?: string): Article {
      const article = articles.find((a) => a.id === id)
      if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在')
      const nextStatus = PUBLISH_TRANSITIONS[article.status][action]
      if (!nextStatus) {
        throw new AppError(409, 'INVALID_TRANSITION', `当前状态「${article.status}」不允许执行「${action}」`)
      }
      if (action === 'reject' && !reason) {
        throw new AppError(400, 'REASON_REQUIRED', '退回必须填写原因')
      }
      const now = new Date().toISOString()
      article.status = nextStatus
      article.updatedAt = now
      article.updatedBy = actor.displayName
      if (action === 'approve') article.publishedAt = now
      if (action === 'withdraw') article.publishedAt = undefined
      if (action === 'reject') article.rejectReason = reason
      if (action === 'submit' || action === 'approve') article.rejectReason = undefined
      appendLog(actor, action, article, reason || actionLabel(action))
      return article
    },

    listAuditLogs(params: URLSearchParams): Paged<AuditLog> {
      const q = parseQuery(params)
      return paginate(logs, q.page!, q.pageSize!)
    },

    overview() {
      const count = (s: PublishStatus) => articles.filter((a) => a.status === s).length
      return {
        articleCount: articles.length,
        publishedCount: count('published'),
        pendingReviewCount: count('pending_review'),
        draftCount: count('draft'),
        rejectedCount: count('rejected'),
        sectionCount: MOCK_SECTIONS.length,
        recentArticles: sortArticles(articles, 'updated')
          .slice(0, 5)
          .map((a) => ({ id: a.id, title: a.title, section: a.section, status: a.status })),
        recentLogs: logs.slice(0, 8),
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
  }[action]
}

export type Store = ReturnType<typeof createStore>
