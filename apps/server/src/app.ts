import express, { type Express, type Request, type Response, type NextFunction } from 'express'
import cors from 'cors'
import {
  API_PATHS,
  type ApiResponse,
} from '@gka/shared'
import { loadConfig, type ServerConfig } from './config.js'
import { createSqliteStore, createStore, type Actor, type Store } from './data/store.js'
import { AppError, type TransitionAction, parseAction, parseRejectReason, validateArticleInput } from './validation.js'

const STARTED_AT = Date.now()

function respond<T>(res: Response, data: T, cfg: ServerConfig, message?: string): void {
  const body: ApiResponse<T> = {
    ok: true,
    data,
    meta: {
      source: cfg.dataSource,
      timestamp: new Date().toISOString(),
      ...(message ? { message } : {}),
    },
  }
  res.json(body)
}

/** 管理端动作权限矩阵：editor 负责采编与提交，admin 负责审核/发布/撤回 */
const ACTION_ROLES: Record<TransitionAction, Array<Actor['role']>> = {
  submit: ['editor', 'admin'],
  approve: ['admin'],
  reject: ['admin'],
  withdraw: ['admin'],
}

function requireActor(req: Request): Actor {
  const role = req.header('x-demo-role')
  const user = req.header('x-demo-user')
  if (role !== 'editor' && role !== 'admin') {
    throw new AppError(401, 'UNAUTHORIZED', '管理端操作需要编辑或管理员身份（x-demo-role / x-demo-user）')
  }
  const username = user || (role === 'admin' ? 'admin' : 'editor')
  const displayName = role === 'admin' ? '演示管理员' : '演示编辑'
  return { role, username, displayName }
}

export function createApp(cfg: ServerConfig = loadConfig(), store?: Store): Express {
  const activeStore = store ?? (cfg.dataSource === 'real'
    ? createSqliteStore(cfg.sqlitePath, { syncDelayMs: cfg.syncDelayMs })
    : createStore({ syncDelayMs: cfg.syncDelayMs }))
  const app = express()
  app.use(cors())
  app.use(express.json())

  // 统一异步/同步错误处理，保证所有错误响应形状一致
  const handle = (fn: (req: Request, res: Response, next: NextFunction) => void | Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next)
    }

  /* ---------------- 公开接口（H5 / 小程序，仅已发布内容） ---------------- */

  app.get(API_PATHS.health, (_req, res) => {
    respond(
      res,
      {
        status: 'ok' as const,
        service: 'gka-server',
        version: '0.3.0',
        dataSource: cfg.dataSource,
        uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
      },
      cfg,
    )
  })

  app.get(API_PATHS.sections, (_req, res) => respond(res, activeStore.listSections(), cfg))

  app.get(API_PATHS.articles, (req, res) => {
    respond(res, activeStore.listPublic(new URLSearchParams(req.query as Record<string, string>)), cfg)
  })

  app.get(API_PATHS.articleDetailPattern, handle((req, res) => {
    const article = activeStore.getPublicById(req.params.id)
    if (!article) {
      throw new AppError(404, 'NOT_FOUND', '文章不存在或未发布')
    }
    respond(res, article, cfg)
  }))

  /** 第五阶段：公开朗读资源（仅已发布且已同步） */
  app.get('/api/articles/:id/audio', handle((req, res) => {
    const article = activeStore.getPublicById(req.params.id)
    if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在或未发布')
    respond(res, article.audioReading, cfg)
  }))

  /* ---------------- 鉴权 ---------------- */

  app.post(API_PATHS.authLogin, handle((req, res) => {
    const { username, password } = req.body || {}
    const user = typeof username === 'string' && typeof password === 'string'
      ? activeStore.findUser(username, password)
      : undefined
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', '账号或密码错误（演示账号见 .env.example）')
    }
    respond(res, { user, token: `demo-token-${user.role}` }, cfg, '模拟鉴权，仅用于本地骨架验证')
  }))

  app.get(API_PATHS.authMe, (req, res) => {
    const role = req.header('x-demo-role') || 'viewer'
    respond(res, {
      id: 'u-demo',
      username: 'demo',
      displayName: '演示用户',
      role: role === 'admin' || role === 'editor' ? role : 'viewer',
    }, cfg)
  })

  /* ---------------- 管理端接口（鉴权 + 审计） ---------------- */

  app.get(API_PATHS.adminOverview, handle((_req, res) => {
    requireActor(_req)
    respond(res, activeStore.overview(), cfg)
  }))

  app.get(API_PATHS.adminArticles, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.listAdmin(new URLSearchParams(req.query as Record<string, string>)), cfg)
  }))

  app.get(API_PATHS.adminAuditLogs, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.listAuditLogs(new URLSearchParams(req.query as Record<string, string>)), cfg)
  }))

  app.get(API_PATHS.adminArticleDetailPattern, handle((req, res) => {
    requireActor(req)
    const article = activeStore.getAdminById(req.params.id)
    if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在')
    respond(res, article, cfg)
  }))

  app.post(API_PATHS.adminArticles, handle((req, res) => {
    const actor = requireActor(req)
    const input = validateArticleInput(req.body)
    const article = activeStore.create(input, actor)
    respond(res, article, cfg, '已创建草稿')
  }))

  app.put(API_PATHS.adminArticleDetailPattern, handle((req, res) => {
    const actor = requireActor(req)
    const input = validateArticleInput(req.body)
    const article = activeStore.update(req.params.id, input, actor)
    respond(res, article, cfg, '已保存修改')
  }))

  app.post(API_PATHS.adminArticleActionPattern, handle((req, res) => {
    const actor = requireActor(req)
    const action = parseAction(req.params.action)
    if (!ACTION_ROLES[action].includes(actor.role)) {
      throw new AppError(403, 'FORBIDDEN', `当前角色「${actor.role}」无权执行「${action}」`)
    }
    const reason = action === 'reject' ? parseRejectReason(req.body?.reason) : undefined
    const article = activeStore.transition(req.params.id, action, actor, reason)
    respond(res, article, cfg, '状态已更新')
  }))

  /* ---------------- 第五阶段：AI 语音朗读与同步 ---------------- */

  app.get(API_PATHS.adminArticleVoicePattern, handle((req, res) => {
    requireActor(req)
    const voice = activeStore.getVoice(req.params.id)
    if (!voice) throw new AppError(404, 'NOT_FOUND', '文章不存在')
    respond(res, voice, cfg)
  }))

  app.post(API_PATHS.adminArticleVoiceGeneratePattern, handle(async (req, res) => {
    const actor = requireActor(req)
    const voice = await activeStore.generateVoice(req.params.id, actor)
    respond(res, voice, cfg, '语音已按当前正文版本生成')
  }))

  app.post(API_PATHS.adminArticleVoiceRetryPattern, handle(async (req, res) => {
    const actor = requireActor(req)
    const voice = await activeStore.generateVoice(req.params.id, actor)
    respond(res, voice, cfg, '语音已重新生成')
  }))

  app.get(API_PATHS.adminArticleSyncPattern, handle((req, res) => {
    requireActor(req)
    const sync = activeStore.getSync(req.params.id)
    if (!sync) throw new AppError(404, 'NOT_FOUND', '文章不存在')
    respond(res, sync, cfg)
  }))

  app.post(API_PATHS.adminArticleSyncRunPattern, handle((req, res) => {
    const actor = requireActor(req)
    if (actor.role !== 'admin') throw new AppError(403, 'FORBIDDEN', '仅管理员可手动触发同步')
    const article = activeStore.runSync(req.params.id, actor)
    respond(res, { syncStatus: article.syncStatus, syncAt: article.syncAt }, cfg, '已同步')
  }))

  // 404 与统一错误：正确区分 API 路径，避免返回 HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({
      ok: false,
      data: null,
      meta: { source: cfg.dataSource, timestamp: new Date().toISOString(), message: '接口不存在', code: 'NOT_FOUND' },
    })
  })

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const source = cfg.dataSource
    const timestamp = new Date().toISOString()
    if (err instanceof AppError) {
      res.status(err.status).json({
        ok: false,
        data: null,
        meta: { source, timestamp, message: err.message, code: err.code },
      })
      return
    }
    // 避免泄漏内部堆栈；记录服务端日志便于排查
    console.error('[gka-server] unexpected error:', err)
    res.status(500).json({
      ok: false,
      data: null,
      meta: { source, timestamp, message: '服务内部错误', code: 'INTERNAL_ERROR' },
    })
  })

  return app
}
