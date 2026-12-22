/**
 * 第五阶段：本地 SQLite 持久化层（决策 E）。
 * 使用 Node v22 内置 node:sqlite（DatabaseSync），零外部依赖；
 * H5 演示台与后台共用同一数据库文件，重启不丢失。
 * DATA_SOURCE=mock 时本模块不启用，仍走内存 store。
 */
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  MOCK_ARTICLES,
  MOCK_AUDIT_LOGS,
  MOCK_SECTIONS,
  type Article,
  type AuditLog,
  type MediaAsset,
  type MediaKind,
  type SectionMeta,
  type UserEvent,
  type UserEventType,
  type VoiceSettings,
} from '@gka/shared'
import { buildLicensedBgmSeed } from '../services/audio/assets.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  status TEXT NOT NULL,
  section TEXT NOT NULL,
  display_mode TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  sync_status TEXT NOT NULL,
  published_at TEXT,
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, published_at);
CREATE INDEX IF NOT EXISTS idx_articles_section ON articles(section);
CREATE INDEX IF NOT EXISTS idx_articles_sync ON articles(sync_status);
CREATE INDEX IF NOT EXISTS idx_articles_content_hash ON articles(content_hash);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  article_id TEXT NOT NULL,
  article_title TEXT NOT NULL,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp);

/* ===== 后台管理系统扩展表（与 H5 共用同一 SQLite 库） ===== */
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  alt TEXT,
  caption TEXT,
  source_note TEXT,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_article ON media_assets(article_id, kind);

CREATE TABLE IF NOT EXISTS user_events (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  type TEXT NOT NULL,
  article_id TEXT NOT NULL,
  article_title TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  meta TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_visitor ON user_events(visitor_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_events_type ON user_events(type, timestamp);
CREATE INDEX IF NOT EXISTS idx_events_article ON user_events(article_id, timestamp);

CREATE TABLE IF NOT EXISTS voice_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sections (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);
`

export interface DbHandle {
  db: DatabaseSync
  close(): void
}

export function openDatabase(filePath: string): DbHandle {
  // 确保数据库所在目录存在，避免首次以 DATA_SOURCE=real 启动时因父目录缺失而失败
  if (filePath !== ':memory:') mkdirSync(dirname(filePath), { recursive: true })
  const db = new DatabaseSync(filePath)
  db.exec(SCHEMA)
  seedIfEmpty(db)
  seedLicensedBgm(db)
  return { db, close: () => db.close() }
}

/** 授权背景音乐作为站内媒体资产幂等落库（无论 articles 是否已初始化） */
function seedLicensedBgm(db: DatabaseSync): void {
  const { asset, data } = buildLicensedBgmSeed()
  db.prepare(
    `INSERT OR IGNORE INTO media_assets (id, article_id, kind, filename, mime_type, size_bytes, alt, caption, source_note, data, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    asset.id, asset.articleId, asset.kind, asset.filename, asset.mimeType, asset.sizeBytes,
    asset.alt || null, asset.caption || null, asset.sourceNote || null, data, asset.createdAt, asset.createdBy,
  )
}

function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS c FROM articles').get() as { c: number }
  if (row.c > 0) return
  const insert = db.prepare(
    'INSERT OR IGNORE INTO articles (id, data, status, section, display_mode, content_hash, sync_status, published_at, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const a of MOCK_ARTICLES) {
    insert.run(
      a.id, JSON.stringify(a), a.status, a.section, a.displayMode,
      a.contentHash, a.syncStatus, a.publishedAt || null, a.updatedAt, a.createdAt,
    )
  }
  const insertLog = db.prepare(
    'INSERT OR IGNORE INTO audit_logs (id, timestamp, actor, actor_role, action, article_id, article_title, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const l of MOCK_AUDIT_LOGS) {
    insertLog.run(l.id, l.timestamp, l.actor, l.actorRole, l.action, l.articleId, l.articleTitle, l.detail || null)
  }
  const insertSection = db.prepare(
    'INSERT OR IGNORE INTO sections (key, title, subtitle, sort_order) VALUES (?, ?, ?, ?)',
  )
  for (const s of MOCK_SECTIONS) {
    insertSection.run(s.key, s.title, s.subtitle, s.order)
  }
  const insertVoice = db.prepare('INSERT OR IGNORE INTO voice_settings (id, data) VALUES (1, ?)')
  insertVoice.run(JSON.stringify(DEFAULT_VOICE_SETTINGS))
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceId: 'placeholder-neutral',
  rate: 1,
  pitch: 0,
  volume: 1,
  format: 'mp3',
  updatedAt: '',
  updatedBy: 'system',
}

export function dbListArticles(db: DatabaseSync): Article[] {
  const rows = db.prepare('SELECT data FROM articles ORDER BY updated_at DESC').all() as Array<{ data: string }>
  return rows.map((r) => JSON.parse(r.data) as Article)
}

export function dbSaveArticle(db: DatabaseSync, article: Article): void {
  db.prepare(
    `INSERT INTO articles (id, data, status, section, display_mode, content_hash, sync_status, published_at, updated_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       data = excluded.data, status = excluded.status, section = excluded.section,
       display_mode = excluded.display_mode, content_hash = excluded.content_hash,
       sync_status = excluded.sync_status, published_at = excluded.published_at,
       updated_at = excluded.updated_at`,
  ).run(
    article.id, JSON.stringify(article), article.status, article.section, article.displayMode,
    article.contentHash, article.syncStatus, article.publishedAt || null, article.updatedAt, article.createdAt,
  )
}

export function dbListAuditLogs(db: DatabaseSync): AuditLog[] {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY timestamp DESC').all() as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: String(r.id),
    timestamp: String(r.timestamp),
    actor: String(r.actor),
    actorRole: r.actor_role as AuditLog['actorRole'],
    action: r.action as AuditLog['action'],
    articleId: String(r.article_id),
    articleTitle: String(r.article_title),
    ...(r.detail ? { detail: String(r.detail) } : {}),
  }))
}

export function dbAppendAuditLog(db: DatabaseSync, log: AuditLog): void {
  db.prepare(
    'INSERT INTO audit_logs (id, timestamp, actor, actor_role, action, article_id, article_title, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(log.id, log.timestamp, log.actor, log.actorRole, log.action, log.articleId, log.articleTitle, log.detail || null)
}

/* ===== 后台扩展：媒体资源（二进制存 SQLite BLOB，H5 与后台统一读取） ===== */

export interface MediaRow {
  asset: MediaAsset
  data: Buffer
}

function mediaAssetFromRow(r: Record<string, unknown>): MediaAsset {
  return {
    id: String(r.id),
    articleId: String(r.article_id),
    kind: r.kind as MediaKind,
    filename: String(r.filename),
    url: `/api/media/${encodeURIComponent(String(r.id))}/file`,
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    ...(r.alt ? { alt: String(r.alt) } : {}),
    ...(r.caption ? { caption: String(r.caption) } : {}),
    ...(r.source_note ? { sourceNote: String(r.source_note) } : {}),
    createdAt: String(r.created_at),
    createdBy: String(r.created_by),
  }
}

export function dbInsertMedia(
  db: DatabaseSync,
  asset: Omit<MediaAsset, 'url'>,
  data: Buffer,
): MediaAsset {
  db.prepare(
    `INSERT INTO media_assets (id, article_id, kind, filename, mime_type, size_bytes, alt, caption, source_note, data, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    asset.id, asset.articleId, asset.kind, asset.filename, asset.mimeType, asset.sizeBytes,
    asset.alt || null, asset.caption || null, asset.sourceNote || null, data, asset.createdAt, asset.createdBy,
  )
  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(asset.id) as Record<string, unknown>
  return mediaAssetFromRow(row)
}

export function dbListMedia(db: DatabaseSync, articleId?: string, kind?: MediaKind): MediaAsset[] {
  const clauses: string[] = []
  const args: Array<string | number> = []
  if (articleId) { clauses.push('article_id = ?'); args.push(articleId) }
  if (kind) { clauses.push('kind = ?'); args.push(kind) }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const rows = db.prepare(`SELECT * FROM media_assets ${where} ORDER BY created_at DESC`).all(...args) as Array<Record<string, unknown>>
  return rows.map(mediaAssetFromRow)
}

export function dbGetMedia(db: DatabaseSync, id: string): MediaRow | undefined {
  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) return undefined
  return { asset: mediaAssetFromRow(row), data: Buffer.from(row.data as Uint8Array) }
}

export function dbDeleteMedia(db: DatabaseSync, id: string): boolean {
  const r = db.prepare('DELETE FROM media_assets WHERE id = ?').run(id)
  return Number(r.changes) > 0
}

/* ===== 后台扩展：H5 用户行为记录 ===== */

export function dbInsertEvent(db: DatabaseSync, event: UserEvent): void {
  db.prepare(
    'INSERT INTO user_events (id, visitor_id, type, article_id, article_title, timestamp, meta) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    event.id, event.visitorId, event.type, event.articleId, event.articleTitle, event.timestamp,
    event.meta ? JSON.stringify(event.meta) : null,
  )
}

export function dbListEvents(
  db: DatabaseSync,
  filter: { type?: UserEventType; visitorId?: string; articleId?: string; limit?: number } = {},
): UserEvent[] {
  const clauses: string[] = []
  const args: Array<string | number> = []
  if (filter.type) { clauses.push('type = ?'); args.push(filter.type) }
  if (filter.visitorId) { clauses.push('visitor_id = ?'); args.push(filter.visitorId) }
  if (filter.articleId) { clauses.push('article_id = ?'); args.push(filter.articleId) }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const limit = Math.min(Math.max(Number(filter.limit) || 200, 1), 1000)
  const rows = db.prepare(`SELECT * FROM user_events ${where} ORDER BY timestamp DESC LIMIT ?`).all(...args, limit) as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: String(r.id),
    visitorId: String(r.visitor_id),
    type: r.type as UserEventType,
    articleId: String(r.article_id),
    articleTitle: String(r.article_title),
    timestamp: String(r.timestamp),
    ...(r.meta ? { meta: JSON.parse(String(r.meta)) as UserEvent['meta'] } : {}),
  }))
}

/* ===== 后台扩展：板块配置与音色配置 ===== */

export function dbListSections(db: DatabaseSync): SectionMeta[] {
  const rows = db.prepare('SELECT * FROM sections ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>
  return rows.map((r) => ({
    key: r.key as SectionMeta['key'],
    title: String(r.title),
    subtitle: String(r.subtitle),
    order: Number(r.sort_order),
  }))
}

export function dbUpdateSection(db: DatabaseSync, section: SectionMeta): void {
  db.prepare(
    'UPDATE sections SET title = ?, subtitle = ?, sort_order = ? WHERE key = ?',
  ).run(section.title, section.subtitle, section.order, section.key)
}

export function dbGetVoiceSettings(db: DatabaseSync): VoiceSettings {
  const row = db.prepare('SELECT data FROM voice_settings WHERE id = 1').get() as { data: string } | undefined
  return row ? (JSON.parse(row.data) as VoiceSettings) : { ...DEFAULT_VOICE_SETTINGS }
}

export function dbSaveVoiceSettings(db: DatabaseSync, settings: VoiceSettings): void {
  db.prepare('INSERT INTO voice_settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data')
    .run(JSON.stringify(settings))
}
