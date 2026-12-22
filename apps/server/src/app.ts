import express, { type Express, type Request, type Response } from 'express'
import cors from 'cors'
import { API_PATHS, type ApiResponse, type AdminOverviewData } from '@gka/shared'
import { loadConfig, type ServerConfig } from './config.js'
import { listSections, listArticles, getArticleById, findUser } from './data/store.js'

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

export function createApp(cfg: ServerConfig = loadConfig()): Express {
  const app = express()
  app.use(cors())
  app.use(express.json())

  app.get(API_PATHS.health, (_req: Request, res: Response) => {
    respond(
      res,
      {
        status: 'ok' as const,
        service: 'gka-server',
        version: '0.1.0',
        dataSource: cfg.dataSource,
        uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
      },
      cfg,
    )
  })

  app.get(API_PATHS.sections, (_req, res) => respond(res, listSections(), cfg))

  app.get(API_PATHS.articles, (req, res) => {
    const section = typeof req.query.section === 'string' ? req.query.section : undefined
    const featured = req.query.featured === '1'
    const today = req.query.today === '1'
    respond(res, listArticles({ section, featured, today }), cfg)
  })

  app.get(API_PATHS.articleDetailPattern, (req, res) => {
    const article = getArticleById(req.params.id)
    if (!article) {
      res.status(404).json({ ok: false, data: null, meta: { source: cfg.dataSource, timestamp: new Date().toISOString(), message: '文章不存在' } })
      return
    }
    respond(res, article, cfg)
  })

  app.post(API_PATHS.authLogin, (req, res) => {
    const { username, password } = req.body || {}
    const user = typeof username === 'string' && typeof password === 'string'
      ? findUser(username, password)
      : undefined
    if (!user) {
      res.status(401).json({ ok: false, data: null, meta: { source: cfg.dataSource, timestamp: new Date().toISOString(), message: '账号或密码错误（演示账号见 .env.example）' } })
      return
    }
    respond(res, { user, token: `demo-token-${user.role}` }, cfg, '模拟鉴权，仅用于本地骨架验证')
  })

  app.get(API_PATHS.authMe, (req, res) => {
    const role = req.header('x-demo-role') || 'viewer'
    respond(res, {
      id: 'u-demo',
      username: 'demo',
      displayName: '演示用户',
      role: role === 'admin' || role === 'editor' ? role : 'viewer',
    }, cfg)
  })

  app.get(API_PATHS.adminOverview, (_req, res) => {
    const articles = listArticles()
    const data: AdminOverviewData = {
      articleCount: articles.length,
      sectionCount: listSections().length,
      dataSource: cfg.dataSource,
      recentArticles: articles.slice(0, 5).map((a) => ({ id: a.id, title: a.title, section: a.section })),
    }
    respond(res, data, cfg)
  })

  app.get(API_PATHS.adminArticles, (_req, res) => respond(res, listArticles(), cfg))

  return app
}
