/**
 * 第五阶段真实 SQLite 数据源端到端验证（手动运行脚本，非 node --test）。
 * 运行：DATA_SOURCE=real SQLITE_PATH=<tmp> SYNC_DELAY_MS=2000 PORT=3099 node apps/server/dist/index.js &
 *       node apps/server/tests/stage5-e2e-manual.mjs
 */
import assert from 'node:assert/strict'

const base = 'http://127.0.0.1:3099'
const ADMIN = { 'content-type': 'application/json', 'x-demo-role': 'admin', 'x-demo-user': 'admin' }
const EDITOR = { 'content-type': 'application/json', 'x-demo-role': 'editor', 'x-demo-user': 'editor' }

async function req(path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: res.status, body: await res.json() }
}

const input = {
  title: '【示例】第五阶段真实DB验证',
  summary: '验证 SQLite 持久化与语音同步链路的模拟摘要',
  displayMode: 'standard_article',
  section: 'world',
  tags: ['示例'],
  readMinutes: 5,
  previewSegments: [{ type: 'text', text: '动态预览段落占位。' }],
  bodyBlocks: [{ type: 'paragraph', text: '这是用于验证真实数据库持久化的模拟正文。' }],
  sources: [{ label: '【示例】占位来源' }],
  sourceInfo: { name: '模拟数据源', copyrightNote: '【示例】占位授权备注' },
}

const health = await req('/api/health')
assert.equal(health.body.data.dataSource, 'real')
console.log('✅ health: dataSource=real')

const created = await req('/api/admin/articles', { method: 'POST', headers: ADMIN, body: input })
assert.equal(created.status, 200)
const id = created.body.data.id
assert.equal(created.body.data.displayMode, 'standard_article')
console.log('✅ create: draft in SQLite, id=' + id)

await req(`/api/admin/articles/${id}/submit`, { method: 'POST', headers: EDITOR })
const before = await req(`/api/admin/articles/${id}/approve`, { method: 'POST', headers: ADMIN })
assert.equal(before.status, 422)
assert.equal(before.body.meta.code, 'PUBLISH_GATE_FAILED')
console.log('✅ gate: publish blocked before voice ready (PUBLISH_GATE_FAILED)')

const voice = await req(`/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
assert.equal(voice.body.data.status, 'ready')
assert.ok(voice.body.data.segments.length >= 1)
console.log('✅ voice: ready, segments=' + voice.body.data.segments.length + ', hash=' + voice.body.data.contentHash)

const approved = await req(`/api/admin/articles/${id}/approve`, { method: 'POST', headers: ADMIN })
assert.equal(approved.body.data.status, 'published')
assert.equal(approved.body.data.syncStatus, 'pending')
console.log('✅ approve: published, syncStatus=pending (60s delay)')

const early = await req(`/api/articles/${id}`)
assert.equal(early.status, 404)
console.log('✅ sync: not visible before delay (404)')

// 同步定时器每 5 秒 tick 一次，等待 7 秒覆盖「2 秒延迟 + 下一个 tick」
await new Promise((r) => setTimeout(r, 7000))
const later = await req(`/api/articles/${id}`)
assert.equal(later.status, 200)
assert.equal(later.body.data.syncStatus, 'synced')
console.log('✅ sync: visible after delay via sync tick (200), syncStatus=synced')

const adminDetail = await req(`/api/admin/articles/${id}`, { headers: ADMIN })
assert.equal(adminDetail.body.data.syncStatus, 'synced')
assert.ok(adminDetail.body.data.syncAt)
console.log('✅ admin: syncStatus + syncAt persisted in SQLite')

const publicList = await req(`/api/articles`)
assert.ok(publicList.body.data.items.some((x) => x.id === id))
console.log('✅ h5: published article appears in public list (displayMode=' + later.body.data.displayMode + ')')

const audio = await req(`/api/articles/${id}/audio`)
assert.equal(audio.body.data.status, 'ready')
assert.equal(audio.body.data.contentHash, later.body.data.contentHash)
assert.ok(audio.body.data.segments.length >= 1)
console.log('✅ audio: public endpoint returns ready reading with matching hash')

// 正文修改后语音失效 + 重新生成一致
const edited = await req(`/api/admin/articles/${id}`, {
  method: 'PUT',
  headers: EDITOR,
  body: { ...input, summary: '验证版本一致性的修订摘要' },
})
assert.equal(edited.body.data.audioReading.status, 'stale')
console.log('✅ version: body edit → voice stale')

const regenerated = await req(`/api/admin/articles/${id}/voice/retry`, { method: 'POST', headers: ADMIN })
assert.equal(regenerated.body.data.contentHash, edited.body.data.contentHash)
console.log('✅ version: regenerated voice hash matches new body')

console.log('\nALL_STAGE5_E2E_CHECKS_PASSED')
