import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../dist/app.js'
import { loadConfig } from '../dist/config.js'

const app = createApp(loadConfig({ DATA_SOURCE: 'mock' }))
const server = app.listen(0)
const base = `http://127.0.0.1:${server.address().port}`

test.after(() => server.close())

async function get(path) {
  const res = await fetch(base + path)
  return { status: res.status, body: await res.json() }
}

test('健康检查返回 ok 且标注数据来源', async () => {
  const { status, body } = await get('/api/health')
  assert.equal(status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.data.status, 'ok')
  assert.equal(body.meta.source, 'mock')
})

test('板块接口返回四个内容板块', async () => {
  const { body } = await get('/api/sections')
  assert.equal(body.data.length, 4)
  assert.deepEqual(body.data.map((s) => s.key), ['world', 'worth', 'behind', 'angle'])
})

test('文章列表支持筛选与详情查询', async () => {
  const featured = await get('/api/articles?featured=1')
  assert.ok(featured.body.data.length >= 1)
  const detail = await get('/api/articles/demo-001')
  assert.equal(detail.status, 200)
  assert.equal(detail.body.data.id, 'demo-001')
  const missing = await get('/api/articles/not-exist')
  assert.equal(missing.status, 404)
})

test('模拟登录校验演示账号并明确标注来源', async () => {
  const ok = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'change-me' }),
  })
  const body = await ok.json()
  assert.equal(ok.status, 200)
  assert.equal(body.data.user.role, 'admin')
  assert.equal(body.meta.source, 'mock')

  const bad = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong' }),
  })
  assert.equal(bad.status, 401)
})
