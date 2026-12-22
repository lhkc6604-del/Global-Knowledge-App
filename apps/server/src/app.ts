import express, { type Express, type Request, type Response, type NextFunction } from 'express'
import cors from 'cors'
import { API_PATHS, type ApiResponse } from '@gka/shared'
import { hasRealTts, loadConfig, type ServerConfig } from './config.js'
import { createSqliteStore, createStore, type Actor, type Store, type StoreOptions } from './data/store.js'
import { createCloudTtsAdapter } from './services/tts/cloudTtsAdapter.js'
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

function requireAdmin(req: Request): Actor {
  const actor = requireActor(req)
  if (actor.role !== 'admin') throw new AppError(403, 'FORBIDDEN', '仅管理员可执行该操作')
  return actor
}

/** 依据配置构造统一 store（供 app 与入口定时器共用，确保 TTS/DeepSeek 配置一致生效） */
export function createStoreForConfig(cfg: ServerConfig): Store & { close?: () => void } {
  const storeOptions: StoreOptions = {
    syncDelayMs: cfg.syncDelayMs,
    deepseek: cfg.deepseekApiKey
      ? { apiKey: cfg.deepseekApiKey, baseUrl: cfg.deepseekBaseUrl, model: cfg.deepseekModel }
      : undefined,
    ttsAdapter: hasRealTts(cfg)
      ? createCloudTtsAdapter({
          provider: cfg.ttsProvider || cfg.ttsBaseUrl,
          baseUrl: cfg.ttsBaseUrl,
          apiKey: cfg.ttsApiKey,
          model: cfg.ttsModel,
          voice: cfg.ttsVoice,
        })
      : undefined,
  }
  return cfg.dataSource === 'real'
    ? createSqliteStore(cfg.sqlitePath, storeOptions)
    : createStore(storeOptions)
}

export function createApp(cfg: ServerConfig = loadConfig(), store?: Store): Express {
  const activeStore = store ?? createStoreForConfig(cfg)
  const app = express()
  app.use(cors())
  // 图片/图表以上传方式入库（base64 JSON），放宽请求体上限至 12MB
  app.use(express.json({ limit: '12mb' }))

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
        version: '0.4.0',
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
    if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在或未发布')
    respond(res, article, cfg)
  }))

  /** 第五阶段：公开朗读资源（仅已发布且已同步） */
  app.get('/api/articles/:id/audio', handle((req, res) => {
    const article = activeStore.getPublicById(req.params.id)
    if (!article) throw new AppError(404, 'NOT_FOUND', '文章不存在或未发布')
    respond(res, article.audioReading, cfg)
  }))

  /** 后台媒体资源：H5 与后台统一读取图片/图表/真实音频文件，支持 HTTP Range（<audio> 拖动进度必需） */
  app.get(API_PATHS.mediaFilePattern, handle((req, res) => {
    const row = activeStore.getMedia(req.params.id)
    if (!row) throw new AppError(404, 'NOT_FOUND', '媒体资源不存在')
    const total = row.data.length
    res.setHeader('Content-Type', row.asset.mimeType)
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Cache-Control', 'public, max-age=86400')
    const range = req.header('range')
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
      if (!m) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end()
        return
      }
      const start = m[1] ? Number(m[1]) : 0
      const end = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total || start < 0) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end()
        return
      }
      const chunk = row.data.subarray(start, end + 1)
      res.status(206)
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`)
      res.setHeader('Content-Length', String(chunk.length))
      res.end(chunk)
      return
    }
    res.setHeader('Content-Length', String(total))
    res.end(row.data)
  }))

  /** H5 用户行为上报：收藏 / 取消收藏 / 分享 / 阅读，落统一数据库供后台查询 */
  app.post(API_PATHS.userEvents, handle((req, res) => {
    const { visitorId, type, articleId, meta } = req.body || {}
    if (typeof visitorId !== 'string' || !visitorId.trim() || visitorId.length > 100) {
      throw new AppError(400, 'VALIDATION_ERROR', 'visitorId 必填')
    }
    if (!['favorite', 'unfavorite', 'share', 'read'].includes(type)) {
      throw new AppError(400, 'VALIDATION_ERROR', '行为类型不支持')
    }
    if (typeof articleId !== 'string' || !articleId.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'articleId 必填')
    }
    const event = activeStore.recordEvent({
      visitorId: visitorId.trim(),
      type,
      articleId: articleId.trim(),
      ...(meta && typeof meta === 'object' ? { meta } : {}),
    })
    respond(res, event, cfg, '行为已记录')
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
    respond(res, { ...activeStore.overview(), ...activeStore.adminMetrics(), dataSource: cfg.dataSource }, cfg)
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
    const actor = requireAdmin(req)
    const article = activeStore.runSync(req.params.id, actor)
    respond(res, { syncStatus: article.syncStatus, syncAt: article.syncAt }, cfg, '已同步')
  }))

  /* ---------------- 后台管理系统扩展：板块 / 媒体 / 用户行为 / 语音管理 / 发布管理 ---------------- */

  app.get(API_PATHS.adminSections, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.listSections(), cfg)
  }))

  app.put(API_PATHS.adminSections, handle((req, res) => {
    const actor = requireAdmin(req)
    const s = activeStore.updateSection(req.body, actor)
    respond(res, s, cfg, '板块配置已保存')
  }))

  app.get(API_PATHS.adminMedia, handle((req, res) => {
    requireActor(req)
    const articleId = typeof req.query.articleId === 'string' ? req.query.articleId : undefined
    const kind = req.query.kind === 'image' || req.query.kind === 'chart' ? req.query.kind : undefined
    respond(res, activeStore.listMedia(articleId, kind), cfg)
  }))

  app.post(API_PATHS.adminMediaUpload, handle((req, res) => {
    const actor = requireActor(req)
    const { articleId, kind, filename, mimeType, dataBase64, alt, caption, sourceNote } = req.body || {}
    if (typeof articleId !== 'string' || !articleId.trim()) throw new AppError(400, 'VALIDATION_ERROR', '须指定关联文章 articleId')
    if (kind !== 'image' && kind !== 'chart' && kind !== 'audio') throw new AppError(400, 'VALIDATION_ERROR', '媒体种类仅支持 image / chart / audio')
    if (typeof dataBase64 !== 'string' || !dataBase64.trim()) throw new AppError(400, 'VALIDATION_ERROR', '缺少文件内容 dataBase64')
    const data = Buffer.from(dataBase64, 'base64')
    const maxBytes = kind === 'audio' ? 20 * 1024 * 1024 : 8 * 1024 * 1024
    if (!data.length || data.length > maxBytes) throw new AppError(400, 'VALIDATION_ERROR', `文件大小须在 1B~${Math.round(maxBytes / 1024 / 1024)}MB 之间`)
    const asset = activeStore.uploadMedia({
      articleId: articleId.trim(),
      kind,
      filename: typeof filename === 'string' && filename.trim() ? filename.trim().slice(0, 120) : `upload-${Date.now()}`,
      mimeType: typeof mimeType === 'string' && mimeType.trim() ? mimeType : kind === 'audio' ? 'audio/mpeg' : 'image/png',
      sizeBytes: data.length,
      ...(typeof alt === 'string' && alt.trim() ? { alt: alt.trim() } : {}),
      ...(typeof caption === 'string' && caption.trim() ? { caption: caption.trim() } : {}),
      ...(typeof sourceNote === 'string' && sourceNote.trim() ? { sourceNote: sourceNote.trim() } : {}),
      data,
    }, actor)
    respond(res, asset, cfg, '上传成功')
  }))

  app.delete('/api/admin/media/:id', handle((req, res) => {
    const actor = requireActor(req)
    const ok = activeStore.deleteMedia(req.params.id, actor)
    if (!ok) throw new AppError(404, 'NOT_FOUND', '媒体资源不存在')
    respond(res, { deleted: true }, cfg, '媒体资源已删除')
  }))

  app.get(API_PATHS.adminUserEvents, handle((req, res) => {
    requireActor(req)
    const type = ['favorite', 'unfavorite', 'share', 'read'].includes(String(req.query.type))
      ? String(req.query.type) as 'favorite' | 'unfavorite' | 'share' | 'read'
      : undefined
    const visitorId = typeof req.query.visitorId === 'string' && req.query.visitorId ? req.query.visitorId : undefined
    const articleId = typeof req.query.articleId === 'string' && req.query.articleId ? req.query.articleId : undefined
    respond(res, activeStore.listEvents({ type, visitorId, articleId }), cfg)
  }))

  app.get('/api/admin/user-events/stats', handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.eventStats(), cfg)
  }))

  app.get(API_PATHS.adminVoiceSettings, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.getVoiceSettings(), cfg)
  }))

  app.put(API_PATHS.adminVoiceSettings, handle((req, res) => {
    const actor = requireAdmin(req)
    respond(res, activeStore.saveVoiceSettings(req.body, actor), cfg, '音色配置已保存')
  }))

  app.get(API_PATHS.adminVoiceQualityPattern, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.voiceQuality(req.params.id), cfg)
  }))

  /** 真实 DeepSeek 文章分析：推荐三个候选声音（文本建议，非语音合成） */
  app.post('/api/admin/articles/:id/voice/recommend', handle(async (req, res) => {
    requireActor(req)
    const rec = await activeStore.recommendVoices(req.params.id)
    respond(res, rec, cfg, '已由 DeepSeek 分析文章并给出三个候选声音（文本建议）')
  }))

  /** 音频系统能力状态：如实披露真实 TTS / DeepSeek / 授权背景音乐是否就绪 */
  app.get('/api/admin/audio/capabilities', handle((req, res) => {
    requireActor(req)
    respond(res, {
      realTtsConfigured: hasRealTts(cfg),
      realTtsProvider: cfg.ttsProvider || null,
      deepseekConfigured: Boolean(cfg.deepseekApiKey),
      deepseekModel: cfg.deepseekApiKey ? cfg.deepseekModel : null,
      licensedBgmMediaId: 'bgm-licensed-001',
      licensedBgmUrl: '/api/media/bgm-licensed-001/file',
      note: hasRealTts(cfg)
        ? '真实云 TTS 已配置，可生成文章真实音频'
        : '真实云 TTS 未配置：文章朗读仍为占位 TTS；授权背景音乐已真实可播放；DeepSeek 仅用于文本分析推荐候选声音',
    }, cfg)
  }))

  app.get(API_PATHS.adminVoiceCache, handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.listVoiceCache(), cfg)
  }))

  app.post(API_PATHS.adminVoiceCacheClear, handle((req, res) => {
    requireAdmin(req)
    const articleId = typeof req.body?.articleId === 'string' && req.body.articleId ? req.body.articleId : undefined
    const cleared = activeStore.clearVoiceCache(articleId)
    respond(res, { cleared }, cfg, `已清理 ${cleared} 条语音缓存`)
  }))

  /* 发布管理：回收站 / 立即发布 / 定时发布 / 紧急下架（具体路径必须先于 :action 通配注册） */

  app.get('/api/admin/trash', handle((req, res) => {
    requireActor(req)
    respond(res, activeStore.listTrash(new URLSearchParams(req.query as Record<string, string>)), cfg)
  }))

  app.post(API_PATHS.adminArticlePublishNowPattern, handle((req, res) => {
    const actor = requireAdmin(req)
    respond(res, activeStore.publishNow(req.params.id, actor), cfg, '已立即发布（60 秒后对 H5 可见）')
  }))

  app.post(API_PATHS.adminArticleSchedulePattern, handle((req, res) => {
    const actor = requireAdmin(req)
    const scheduledAt = typeof req.body?.scheduledAt === 'string' ? req.body.scheduledAt : ''
    respond(res, activeStore.schedule(req.params.id, scheduledAt, actor), cfg, '定时发布已设置')
  }))

  app.post(API_PATHS.adminArticleScheduleCancelPattern, handle((req, res) => {
    const actor = requireAdmin(req)
    respond(res, activeStore.cancelSchedule(req.params.id, actor), cfg, '已取消定时发布')
  }))

  app.post(API_PATHS.adminArticleTakedownPattern, handle((req, res) => {
    const actor = requireAdmin(req)
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : ''
    respond(res, activeStore.takedown(req.params.id, actor, reason), cfg, '已紧急下架')
  }))

  app.post(API_PATHS.adminArticleTrashPattern, handle((req, res) => {
    const actor = requireActor(req)
    respond(res, activeStore.trash(req.params.id, actor), cfg, '已移入回收站')
  }))

  app.post(API_PATHS.adminArticleRestorePattern, handle((req, res) => {
    const actor = requireActor(req)
    respond(res, activeStore.restore(req.params.id, actor), cfg, '已从回收站恢复')
  }))

  app.post(API_PATHS.adminArticlePurgePattern, handle((req, res) => {
    const actor = requireAdmin(req)
    activeStore.purge(req.params.id, actor)
    respond(res, { deleted: true }, cfg, '已彻底删除')
  }))

  /** 状态流转通配路由（放最后，避免遮挡上面具体动作路径） */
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
    console.error('[gka-server] unexpected error:', err)
    res.status(500).json({
      ok: false,
      data: null,
      meta: { source, timestamp, message: '服务内部错误', code: 'INTERNAL_ERROR' },
    })
  })

  return app
}
