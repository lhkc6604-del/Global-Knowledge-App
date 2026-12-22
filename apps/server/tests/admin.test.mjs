/**
 * 后台管理系统专项测试：
 * 9 菜单对应能力、统一数据库/API、按文章上传图片与图表图片、H5 行为上报查询、
 * 音色配置与质量/缓存、发布管理（立即/定时/下架/回收站）、四大板块配置。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../dist/app.js'
import { loadConfig } from '../dist/config.js'
import { createSqliteStore } from '../dist/data/store.js'

const ADMIN = { 'x-demo-role': 'admin', 'x-demo-user': 'admin', 'content-type': 'application/json' }
const EDITOR = { 'x-demo-role': 'editor', 'x-demo-user': 'editor', 'content-type': 'application/json' }

// 1x1 PNG
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function makeServer() {
  const dir = mkdtempSync(join(tmpdir(), 'gka-admin-'))
  const store = createSqliteStore(join(dir, 'test.sqlite'), { syncDelayMs: 0 })
  const app = createApp(loadConfig({ DATA_SOURCE: 'real' }), store)
  const server = app.listen(0)
  const base = `http://127.0.0.1:${server.address().port}`
  return { server, base, store, close: () => { server.close(); store.close(); rmSync(dir, { recursive: true, force: true }) } }
}

async function req(base, path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const ct = res.headers.get('content-type') || ''
  return { status: res.status, body: ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) }
}

const baseInput = (over = {}) => ({
  title: '【示例】后台管理测试文章',
  summary: '用于验证后台管理系统能力的模拟摘要',
  displayMode: 'standard_article',
  section: 'world',
  tags: ['示例'],
  readMinutes: 5,
  previewSegments: [{ type: 'text', text: '动态预览第一段。' }],
  bodyBlocks: [
    { type: 'paragraph', text: '第一段模拟正文。' },
    {
      type: 'chart', chartType: 'bar', title: '示例图表',
      imageUrl: '/api/media/placeholder/file',
      data: [],
      sourceNote: '来源：模拟数据源公开报告',
      altText: '示例图表：展示三个维度的数值对比',
    },
  ],
  sources: [{ label: '【示例】占位参考资料' }],
  sourceInfo: { name: '模拟数据源', copyrightNote: '【示例】占位信息源，无真实授权内容' },
  ...over,
})

test('A1：创建草稿 → 生成语音 → 立即发布 → H5 公开可见（统一 API）', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    assert.equal(created.status, 200)
    const id = created.body.data.id
    assert.ok(id)

    // 未发布时 H5 不可见
    assert.equal((await req(s.base, `/api/articles/${id}`)).status, 404)

    const v = await req(s.base, `/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
    assert.equal(v.body.data.status, 'ready')

    const pub = await req(s.base, `/api/admin/articles/${id}/publish-now`, { method: 'POST', headers: ADMIN })
    assert.equal(pub.status, 200)
    assert.equal(pub.body.data.status, 'published')
    assert.equal(pub.body.data.syncStatus, 'synced') // syncDelayMs=0

    const h5 = await req(s.base, `/api/articles/${id}`)
    assert.equal(h5.status, 200)
    assert.equal(h5.body.data.title, '【示例】后台管理测试文章')
    assert.equal(h5.body.data.bodyBlocks[1].imageUrl, '/api/media/placeholder/file')
    assert.equal(h5.body.data.audioReading.status, 'ready')
  } finally { s.close() }
})

test('A2：图片/图表按文章单独上传、读取文件内容、删除', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: EDITOR, body: baseInput() })
    const id = created.body.data.id

    const img = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: EDITOR,
      body: { articleId: id, kind: 'image', filename: 'cover.png', mimeType: 'image/png', dataBase64: PNG_BASE64, alt: '示例配图' },
    })
    assert.equal(img.status, 200)
    assert.equal(img.body.data.articleId, id)
    assert.match(img.body.data.url, /^\/api\/media\/.+\/file$/)

    const chart = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: EDITOR,
      body: { articleId: id, kind: 'chart', filename: 'chart.png', mimeType: 'image/png', dataBase64: PNG_BASE64, sourceNote: '来源：模拟年报' },
    })
    assert.equal(chart.status, 200)
    // 图表图片缺来源说明应拒绝
    const bad = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: EDITOR,
      body: { articleId: id, kind: 'chart', filename: 'x.png', mimeType: 'image/png', dataBase64: PNG_BASE64 },
    })
    assert.equal(bad.status, 400)

    const file = await req(s.base, img.body.data.url)
    assert.equal(file.status, 200)
    assert.equal(file.body.length > 0, true)

    const list = await req(s.base, `/api/admin/media?articleId=${id}`, { headers: ADMIN })
    assert.equal(list.body.data.length, 2)

    const del = await req(s.base, `/api/admin/media/${chart.body.data.id}`, { method: 'DELETE', headers: ADMIN })
    assert.equal(del.status, 200)
    assert.equal((await req(s.base, `/api/admin/media?articleId=${id}`, { headers: ADMIN })).body.data.length, 1)
  } finally { s.close() }
})

test('A3：H5 收藏/分享/阅读上报到统一后端，后台可查询统计；无社交字段', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    const id = created.body.data.id
    for (const type of ['read', 'favorite', 'share']) {
      const r = await req(s.base, '/api/events', {
        method: 'POST', body: { visitorId: 'v-test-001', type, articleId: id },
      })
      assert.equal(r.status, 200)
    }
    const stats = await req(s.base, '/api/admin/user-events/stats', { headers: ADMIN })
    assert.equal(stats.body.data.reads, 1)
    assert.equal(stats.body.data.favorites, 1)
    assert.equal(stats.body.data.shares, 1)
    assert.equal(stats.body.data.visitors, 1)
    const list = await req(s.base, '/api/admin/user-events?type=favorite', { headers: ADMIN })
    assert.equal(list.body.data.length, 1)
    assert.equal(list.body.data[0].articleId, id)
    // 取消收藏后统计递减
    await req(s.base, '/api/events', { method: 'POST', body: { visitorId: 'v-test-001', type: 'unfavorite', articleId: id } })
    assert.equal((await req(s.base, '/api/admin/user-events/stats', { headers: ADMIN })).body.data.favorites, 0)
    // 无社交字段
    for (const k of ['likes', 'comments', 'followers', 'relatedArticles']) {
      assert.equal(k in created.body.data, false)
    }
  } finally { s.close() }
})

test('A4：音色配置、语音质量检测与缓存清理', async () => {
  const s = makeServer()
  try {
    const saved = await req(s.base, '/api/admin/voice/settings', {
      method: 'PUT', headers: ADMIN,
      body: { voiceId: 'placeholder-calm', rate: 1.2, pitch: 0, volume: 1, format: 'mp3' },
    })
    assert.equal(saved.status, 200)
    assert.equal(saved.body.data.voiceId, 'placeholder-calm')
    assert.equal((await req(s.base, '/api/admin/voice/settings', { headers: ADMIN })).body.data.rate, 1.2)

    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    const id = created.body.data.id
    await req(s.base, `/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
    const q = await req(s.base, `/api/admin/articles/${id}/voice/quality`, { headers: ADMIN })
    assert.equal(q.body.data.passed, true)
    assert.ok(q.body.data.checks.length >= 6)

    const cache = await req(s.base, '/api/admin/voice/cache', { headers: ADMIN })
    assert.ok(cache.body.data.length > 0)
    const cleared = await req(s.base, '/api/admin/voice/cache/clear', { method: 'POST', headers: ADMIN, body: { articleId: id } })
    assert.equal(cleared.body.data.cleared, 1)
    assert.equal((await req(s.base, `/api/admin/articles/${id}/voice/quality`, { headers: ADMIN })).body.data.passed, false)
  } finally { s.close() }
})

test('A5：定时发布、紧急下架、回收站恢复与彻底删除；定时发布仍走门禁', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    const id = created.body.data.id

    // 无语音时定时发布到期不得绕过门禁
    const past = await req(s.base, `/api/admin/articles/${id}/schedule`, {
      method: 'POST', headers: ADMIN, body: { scheduledAt: new Date(Date.now() - 1000).toISOString() },
    })
    assert.equal(past.status, 400)
    const future = new Date(Date.now() + 60000).toISOString()
    assert.equal((await req(s.base, `/api/admin/articles/${id}/schedule`, {
      method: 'POST', headers: ADMIN, body: { scheduledAt: future },
    })).status, 200)
    assert.equal((await req(s.base, `/api/admin/articles/${id}/schedule/cancel`, { method: 'POST', headers: ADMIN })).body.data.scheduledAt, undefined)

    await req(s.base, `/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
    await req(s.base, `/api/admin/articles/${id}/publish-now`, { method: 'POST', headers: ADMIN })
    assert.equal((await req(s.base, `/api/articles/${id}`)).status, 200)

    const down = await req(s.base, `/api/admin/articles/${id}/takedown`, { method: 'POST', headers: ADMIN, body: { reason: '授权核实中' } })
    assert.equal(down.body.data.status, 'draft')
    assert.equal((await req(s.base, `/api/articles/${id}`)).status, 404)

    assert.equal((await req(s.base, `/api/admin/articles/${id}/trash`, { method: 'POST', headers: ADMIN })).body.data.inTrash, true)
    assert.equal((await req(s.base, '/api/admin/trash', { headers: ADMIN })).body.data.total, 1)
    assert.equal((await req(s.base, `/api/admin/articles/${id}/restore`, { method: 'POST', headers: ADMIN })).body.data.inTrash, false)
    await req(s.base, `/api/admin/articles/${id}/trash`, { method: 'POST', headers: ADMIN })
    assert.equal((await req(s.base, `/api/admin/articles/${id}/purge`, { method: 'POST', headers: ADMIN })).status, 200)
    assert.equal((await req(s.base, `/api/admin/articles/${id}`, { headers: ADMIN })).status, 404)
  } finally { s.close() }
})

test('A6：四大板块配置与总览指标（含后台扩展字段）', async () => {
  const s = makeServer()
  try {
    const sections = await req(s.base, '/api/admin/sections', { headers: ADMIN })
    assert.equal(sections.body.data.length, 4)
    const first = sections.body.data[0]
    const updated = await req(s.base, '/api/admin/sections', {
      method: 'PUT', headers: ADMIN, body: { ...first, title: `${first.title}·已配置` },
    })
    assert.equal(updated.status, 200)
    assert.equal((await req(s.base, '/api/sections')).body.data[0].title, `${first.title}·已配置`)
    const ov = await req(s.base, '/api/admin/overview', { headers: ADMIN })
    assert.equal(typeof ov.body.data.mediaCount, 'number')
    assert.equal(typeof ov.body.data.eventCount, 'number')
    assert.equal(typeof ov.body.data.voiceReadyCount, 'number')
    assert.equal(ov.body.data.sectionCount, 4)
  } finally { s.close() }
})
