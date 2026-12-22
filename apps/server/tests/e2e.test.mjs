/**
 * 端到端流程测试（Issue #4）：
 * 管理员创建文章 → 编辑 → 提交审核 → 审核通过发布
 * → H5 首页/板块/搜索展示 → 打开详情 → 收藏（模拟持久化 ID）
 * → 知识库按「已发布」列表过滤后可见 → 撤回后 H5 与知识库均不可见。
 *
 * 说明：本测试在服务端 API 层串联完整业务闭环；H5 收藏持久化使用浏览器 localStorage，
 * 浏览器真实点击与持久化另在 docs/screenshots 的端到端验证中留证。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../dist/app.js'
import { createStore } from '../dist/data/store.js'
import { loadConfig } from '../dist/config.js'

const app = createApp(loadConfig({ DATA_SOURCE: 'mock', SYNC_DELAY_MS: '0' }), createStore({ syncDelayMs: 0 }))
const server = app.listen(0)
const base = `http://127.0.0.1:${server.address().port}`
const ADMIN = { 'x-demo-role': 'admin', 'x-demo-user': 'admin', 'content-type': 'application/json' }
const EDITOR = { 'x-demo-role': 'editor', 'x-demo-user': 'editor', 'content-type': 'application/json' }

test.after(() => server.close())

async function api(path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: res.status, body: await res.json() }
}

test('E2E：管理员创建 → 编辑 → 提交审核 → 审核通过 → H5 展示/详情/收藏 → 知识库 → 撤回', async () => {
  // 1. 管理员登录（模拟鉴权）
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { username: 'admin', password: 'change-me' },
  })
  assert.equal(login.status, 200)
  assert.equal(login.body.data.user.role, 'admin')

  // 2. 创建草稿
  const created = await api('/api/admin/articles', {
    method: 'POST',
    headers: ADMIN,
    body: {
      title: '【示例】E2E 端到端演练文章',
      summary: '端到端流程演练摘要：北欧城市夜间经济',
      displayMode: 'dynamic_article',
      previewSegments: [
        { type: 'text', text: '第一段：北欧城市夜间经济观察。' },
        { type: 'text', text: '第二段：关键词夜间经济、城市治理。' },
      ],
      bodyBlocks: [
        { type: 'paragraph', text: '端到端正文：北欧城市夜间经济观察。关键词：夜间经济、城市治理。' },
        { type: 'heading', text: '背景' },
        { type: 'highlight', text: '重点观点占位卡片' },
      ],
      sources: [{ label: '【示例】占位参考资料', url: 'https://example.invalid/e2e-ref' }],
      section: 'world',
      tags: ['示例', 'E2E', '夜间经济'],
      readMinutes: 6,
      sourceInfo: {
        name: '模拟数据源',
        url: 'https://example.invalid/e2e',
        copyrightNote: '【示例】占位信息源，无真实授权内容',
      },
      isFeatured: true,
      isTodayBrief: true,
    },
  })
  assert.equal(created.status, 200)
  const id = created.body.data.id
  assert.equal(created.body.data.status, 'draft')

  // 3. 编辑草稿
  const edited = await api(`/api/admin/articles/${id}`, {
    method: 'PUT',
    headers: EDITOR,
    body: {
      ...created.body.data,
      summary: '端到端流程演练摘要（已修订）：北欧城市夜间经济',
    },
  })
  assert.equal(edited.status, 200)
  assert.ok(edited.body.data.summary.includes('已修订'))

  // 4. 编辑提交审核
  const submitted = await api(`/api/admin/articles/${id}/submit`, { method: 'POST', headers: EDITOR })
  assert.equal(submitted.status, 200)
  assert.equal(submitted.body.data.status, 'pending_review')

  // 5. 生成语音（发布前须就绪且版本一致）
  const voice = await api(`/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
  assert.equal(voice.status, 200)
  assert.equal(voice.body.data.status, 'ready')

  // 6. 管理员审核通过并发布
  const approved = await api(`/api/admin/articles/${id}/approve`, { method: 'POST', headers: ADMIN })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.status, 'published')

  // 6. H5 首页精选、板块列表、搜索均可读取
  const featured = await api('/api/articles?featured=1')
  assert.ok(featured.body.data.items.some((a) => a.id === id))
  const bySection = await api('/api/articles?section=world')
  assert.ok(bySection.body.data.items.some((a) => a.id === id))
  const searched = await api('/api/articles?q=夜间经济')
  assert.ok(searched.body.data.items.some((a) => a.id === id))

  // 7. 用户打开详情并收藏（持久化收藏文章 ID）
  const detail = await api(`/api/articles/${id}`)
  assert.equal(detail.status, 200)
  assert.equal(detail.body.data.id, id)
  assert.ok(detail.body.data.sourceInfo.copyrightNote)
  const favorites = new Set([id]) // 模拟 localStorage 持久化

  // 8. 知识库：按已发布列表过滤收藏 ID，文章可见
  const published = await api('/api/articles?pageSize=100')
  const publishedMap = new Map(published.body.data.items.map((a) => [a.id, a]))
  const library = [...favorites].map((fid) => publishedMap.get(fid)).filter(Boolean)
  assert.equal(library.length, 1)
  assert.equal(library[0].id, id)

  // 9. 管理员撤回 → H5 详情 404，知识库不再展示该文章
  const withdrawn = await api(`/api/admin/articles/${id}/withdraw`, { method: 'POST', headers: ADMIN })
  assert.equal(withdrawn.status, 200)
  assert.equal((await api(`/api/articles/${id}`)).status, 404)
  const publishedAfter = await api('/api/articles?pageSize=100')
  const mapAfter = new Map(publishedAfter.body.data.items.map((a) => [a.id, a]))
  assert.equal([...favorites].map((fid) => mapAfter.get(fid)).filter(Boolean).length, 0)

  // 10. 审计日志完整记录本次流程
  const logs = await api('/api/admin/audit-logs?pageSize=50', { headers: ADMIN })
  const flow = logs.body.data.items.filter((l) => l.articleId === id).map((l) => l.action)
  for (const action of ['create', 'update', 'submit', 'approve', 'withdraw']) {
    assert.ok(flow.includes(action), `审计日志缺少动作 ${action}`)
  }
})
