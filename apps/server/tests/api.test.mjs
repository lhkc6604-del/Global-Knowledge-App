import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../dist/app.js'
import { createStore } from '../dist/data/store.js'
import { loadConfig } from '../dist/config.js'

const cfg = loadConfig({ DATA_SOURCE: 'mock', SYNC_DELAY_MS: '0' })
// 第五阶段：测试环境同步延迟设为 0，发布即同步；60 秒延迟语义由 stage5.test.mjs 单独验证
const app = createApp(cfg, createStore({ syncDelayMs: 0 }))
const server = app.listen(0)
const base = `http://127.0.0.1:${server.address().port}`

test.after(() => server.close())

const ADMIN = { 'x-demo-role': 'admin', 'x-demo-user': 'admin', 'content-type': 'application/json' }
const EDITOR = { 'x-demo-role': 'editor', 'x-demo-user': 'editor', 'content-type': 'application/json' }

async function get(path, headers = {}) {
  const res = await fetch(base + path, { headers })
  return { status: res.status, body: await res.json() }
}

async function post(path, payload = {}, headers = ADMIN) {
  const res = await fetch(base + path, {
    method: 'POST', headers, body: JSON.stringify(payload),
  })
  return { status: res.status, body: await res.json() }
}

async function voice(id) {
  return post(`/api/admin/articles/${id}/voice/generate`, {}, ADMIN)
}

async function put(path, payload = {}, headers = EDITOR) {
  const res = await fetch(base + path, {
    method: 'PUT', headers, body: JSON.stringify(payload),
  })
  return { status: res.status, body: await res.json() }
}

function sampleInput(overrides = {}) {
  return {
    title: '【示例】端到端测试文章',
    summary: '用于验证发布闭环的模拟摘要',
    displayMode: 'dynamic_article',
    section: 'behind',
    tags: ['示例', '测试'],
    readMinutes: 6,
    previewSegments: [
      { type: 'text', text: '第一段动态预览文字。' },
      { type: 'text', text: '第二段动态预览文字，包含关键词：量子计算。' },
    ],
    bodyBlocks: [
      { type: 'paragraph', text: '用于验证发布闭环的模拟正文，包含可搜索关键词：量子计算。' },
      { type: 'heading', text: '小标题' },
      { type: 'highlight', text: '重点观点卡片' },
    ],
    sources: [{ label: '【示例】占位参考资料', url: 'https://example.invalid/ref' }],
    sourceInfo: {
      name: '模拟数据源',
      url: 'https://example.invalid/source',
      copyrightNote: '【示例】占位信息源，无真实授权内容',
    },
    ...overrides,
  }
}

test('健康检查、板块与公开列表均标注 mock 来源', async () => {
  const h = await get('/api/health')
  assert.equal(h.status, 200)
  assert.equal(h.body.data.status, 'ok')
  assert.equal(h.body.meta.source, 'mock')

  const s = await get('/api/sections')
  assert.deepEqual(s.body.data.map((x) => x.key), ['world', 'worth', 'behind', 'angle'])

  const a = await get('/api/articles')
  assert.ok(a.body.data.items.length >= 4)
  assert.equal(a.body.data.total, a.body.data.items.length)
  assert.equal(a.body.data.pageSize, 20)
  assert.ok(a.body.data.items.every((x) => x.status === 'published'))
})

test('公开详情含三层体验字段、无相关推荐接口，且筛选/搜索/分页可用', async () => {
  const d = await get('/api/articles/demo-001')
  assert.equal(d.status, 200)
  assert.equal(d.body.data.id, 'demo-001')
  assert.ok(d.body.data.content.length > 10)
  assert.ok(d.body.data.sourceInfo.name)
  assert.ok(d.body.data.previewSegments.length > 0)
  assert.ok(d.body.data.bodyBlocks.length > 0)
  assert.ok(d.body.data.sources.length > 0)
  assert.equal(d.body.data.author, undefined)

  // SPEC 明确禁止相关推荐接口
  const rel = await get('/api/articles/demo-001/related')
  assert.equal(rel.status, 404)

  const bySection = await get('/api/articles?section=world')
  assert.ok(bySection.body.data.items.every((x) => x.section === 'world'))

  const search = await get('/api/articles?q=订阅制')
  assert.equal(search.body.data.total, 1)
  assert.equal(search.body.data.items[0].id, 'demo-003')

  const paged = await get('/api/articles?page=2&pageSize=2')
  assert.equal(paged.body.data.items.length, 2)
  assert.equal(paged.body.data.totalPages, 2)
})

test('管理端鉴权与统一错误格式', async () => {
  const noAuth = await get('/api/admin/articles')
  assert.equal(noAuth.status, 401)
  assert.equal(noAuth.body.ok, false)
  assert.equal(noAuth.body.meta.code, 'UNAUTHORIZED')

  const badLogin = await post('/api/auth/login', { username: 'admin', password: 'wrong' }, { 'content-type': 'application/json' })
  assert.equal(badLogin.status, 401)
  assert.equal(badLogin.body.meta.code, 'UNAUTHORIZED')

  const okLogin = await post('/api/auth/login', { username: 'admin', password: 'change-me' }, { 'content-type': 'application/json' })
  assert.equal(okLogin.status, 200)
  assert.equal(okLogin.body.data.user.role, 'admin')

  const missing = await get('/api/articles/not-exist')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.meta.code, 'NOT_FOUND')
})

test('【关键】草稿与待审核内容绝不出现在公开 API', async () => {
  const created = await post('/api/admin/articles', sampleInput({ title: '【示例】保密草稿' }))
  assert.equal(created.status, 200)
  const id = created.body.data.id
  assert.equal(created.body.data.status, 'draft')

  // 草稿不可通过列表、搜索、详情读取
  assert.equal((await get('/api/articles')).body.data.items.some((x) => x.id === id), false)
  assert.equal((await get('/api/articles?q=保密草稿')).body.data.total, 0)
  assert.equal((await get(`/api/articles/${id}`)).status, 404)

  // 提交审核后仍不可见
  const submitted = await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)
  assert.equal(submitted.status, 200)
  assert.equal(submitted.body.data.status, 'pending_review')
  assert.equal((await get('/api/articles')).body.data.items.some((x) => x.id === id), false)
  assert.equal((await get(`/api/articles/${id}`)).status, 404)

  // 管理端可见
  const adminList = await get('/api/admin/articles?status=pending_review', ADMIN)
  assert.equal(adminList.body.data.items.some((x) => x.id === id), true)
})

test('端到端：创建 → 提交审核 → 审核通过 → 公开可见 → 撤回 → 不可见', async () => {
  const created = await post('/api/admin/articles', sampleInput({ title: '【示例】端到端主流程' }))
  assert.equal(created.status, 200)
  const id = created.body.data.id

  assert.equal((await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)).status, 200)
  assert.equal((await voice(id)).body.data.status, 'ready')
  const approved = await post(`/api/admin/articles/${id}/approve`, {}, ADMIN)
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.status, 'published')
  assert.ok(approved.body.data.publishedAt)

  // H5 公开侧现在可读
  const detail = await get(`/api/articles/${id}`)
  assert.equal(detail.status, 200)
  assert.equal(detail.body.data.title, '【示例】端到端主流程')
  assert.equal((await get('/api/articles?q=量子计算')).body.data.items.some((x) => x.id === id), true)

  // 非法流转：已发布不能再次 approve
  const dup = await post(`/api/admin/articles/${id}/approve`, {}, ADMIN)
  assert.equal(dup.status, 409)
  assert.equal(dup.body.meta.code, 'INVALID_TRANSITION')

  // 编辑角色无权审核/撤回
  const forbidden = await post(`/api/admin/articles/${id}/withdraw`, {}, EDITOR)
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.body.meta.code, 'FORBIDDEN')

  // 撤回后公开不可见
  const withdrawn = await post(`/api/admin/articles/${id}/withdraw`, {}, ADMIN)
  assert.equal(withdrawn.status, 200)
  assert.equal(withdrawn.body.data.status, 'draft')
  assert.equal(withdrawn.body.data.publishedAt, undefined)
  assert.equal((await get(`/api/articles/${id}`)).status, 404)
})

test('退回必须填写原因，且记录审计日志；编辑后可重新提交', async () => {
  const created = await post('/api/admin/articles', sampleInput({ title: '【示例】待退回文章' }))
  const id = created.body.data.id
  await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)

  const noReason = await post(`/api/admin/articles/${id}/reject`, {}, ADMIN)
  assert.equal(noReason.status, 400)
  assert.equal(noReason.body.meta.code, 'REASON_REQUIRED')

  const rejected = await post(`/api/admin/articles/${id}/reject`, { reason: '信息源授权备注不清晰' }, ADMIN)
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.data.status, 'rejected')
  assert.equal(rejected.body.data.rejectReason, '信息源授权备注不清晰')
  assert.equal((await get(`/api/articles/${id}`)).status, 404)

  const edited = await put(`/api/admin/articles/${id}`, sampleInput({ title: '【示例】修改后文章' }))
  assert.equal(edited.status, 200)
  const resubmitted = await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)
  assert.equal(resubmitted.body.data.status, 'pending_review')

  const logs = await get('/api/admin/audit-logs?pageSize=50', ADMIN)
  assert.equal(logs.status, 200)
  const articleLogs = logs.body.data.items.filter((l) => l.articleId === id)
  assert.ok(articleLogs.some((l) => l.action === 'create'))
  assert.ok(articleLogs.some((l) => l.action === 'reject' && l.detail === '信息源授权备注不清晰'))
  assert.ok(articleLogs.every((l) => l.actor && l.timestamp))
})

test('输入校验：非法板块、空标题、非法来源 URL 被拒绝', async () => {
  const badSection = await post('/api/admin/articles', sampleInput({ section: 'invalid' }))
  assert.equal(badSection.status, 400)
  assert.equal(badSection.body.meta.code, 'VALIDATION_ERROR')

  const badTitle = await post('/api/admin/articles', sampleInput({ title: '' }))
  assert.equal(badTitle.status, 400)

  const badUrl = await post('/api/admin/articles', sampleInput({
    sourceInfo: { name: '测试源', url: 'ftp://bad', copyrightNote: '占位' },
  }))
  assert.equal(badUrl.status, 400)

  const overview = await get('/api/admin/overview', ADMIN)
  assert.equal(overview.status, 200)
  assert.ok(overview.body.data.publishedCount >= 4)
  assert.ok(Array.isArray(overview.body.data.recentLogs))
})

test('【关键】未授权背景音乐不得发布（SPEC 第3节/第7节）', async () => {
  // 草稿可暂存未授权音频，但审核通过发布必须被门禁拦截
  const created = await post('/api/admin/articles', sampleInput({
    title: '【示例】未授权音频文章',
    backgroundAudio: {
      url: 'https://example.invalid/unlicensed.mp3',
      source: '',
      license: '',
      authorized: false,
    },
  }))
  assert.equal(created.status, 200)
  const id = created.body.data.id
  assert.equal((await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)).status, 200)
  // 先生成语音，隔离出音频授权门禁单独验证
  assert.equal((await voice(id)).body.data.status, 'ready')

  const blocked = await post(`/api/admin/articles/${id}/approve`, {}, ADMIN)
  assert.equal(blocked.status, 422)
  assert.equal(blocked.body.meta.code, 'AUDIO_LICENSE_REQUIRED')
  assert.equal((await get(`/api/articles/${id}`)).status, 404)

  // 审核退回 → 补全授权信息 → 重新提交 → 正常发布
  assert.equal((await post(`/api/admin/articles/${id}/reject`, { reason: '背景音乐缺少授权记录' }, ADMIN)).status, 200)
  await put(`/api/admin/articles/${id}`, sampleInput({
    title: '【示例】已授权音频文章',
    backgroundAudio: {
      url: 'https://example.invalid/licensed.mp3',
      source: '自有版权音频',
      license: '自有版权',
      authorized: true,
    },
  }), EDITOR)
  assert.equal((await post(`/api/admin/articles/${id}/submit`, {}, EDITOR)).status, 200)
  assert.equal((await voice(id)).body.data.status, 'ready')
  const approved = await post(`/api/admin/articles/${id}/approve`, {}, ADMIN)
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.status, 'published')
  assert.equal((await get(`/api/articles/${id}`)).status, 200)
})

test('阶段三 SPEC：结构化正文/动态预览格式校验', async () => {
  const badPreview = await post('/api/admin/articles', sampleInput({ previewSegments: [] }))
  assert.equal(badPreview.status, 400)
  assert.equal(badPreview.body.meta.code, 'VALIDATION_ERROR')

  const badBlocks = await post('/api/admin/articles', sampleInput({ bodyBlocks: [{ type: 'video', url: 'x' }] }))
  assert.equal(badBlocks.status, 400)

  const badAudioUrl = await post('/api/admin/articles', sampleInput({
    backgroundAudio: { url: 'javascript:alert(1)', source: 'x', license: 'x', authorized: true },
  }))
  assert.equal(badAudioUrl.status, 400)
})
