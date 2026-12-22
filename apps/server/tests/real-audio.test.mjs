/**
 * 真实音频专项测试：
 * 1. 授权背景音乐真实字节流（200 + Content-Type + Content-Length + Accept-Ranges）
 * 2. HTTP Range 206 分段响应（<audio> 拖动进度必需）与非法范围 416
 * 3. 文件头校验拒绝假音频（文本/空文件冒充 MP3）
 * 4. 音频上传须填写来源与授权说明
 * 5. 质检如实披露 realAudioReady（占位 TTS 为 false，不伪造）
 * 6. 能力状态接口如实披露真实 TTS / DeepSeek 配置
 * 7. 可插拔真实云 TTS 适配器：未配置时 isPlaceholder=true 且拒绝伪造合成
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../dist/app.js'
import { loadConfig } from '../dist/config.js'
import { createSqliteStore } from '../dist/data/store.js'
import { createCloudTtsAdapter } from '../dist/services/tts/cloudTtsAdapter.js'
import { isPlaceholderAudioUrl, isPlayableAudioUrl, detectAudioFormat, LICENSED_BGM_URL } from '@gka/shared'

const ADMIN = { 'x-demo-role': 'admin', 'x-demo-user': 'admin', 'content-type': 'application/json' }

function makeServer() {
  const dir = mkdtempSync(join(tmpdir(), 'gka-audio-'))
  const store = createSqliteStore(join(dir, 'test.sqlite'), { syncDelayMs: 0 })
  const app = createApp(loadConfig({ DATA_SOURCE: 'real' }), store)
  const server = app.listen(0)
  const base = `http://127.0.0.1:${server.address().port}`
  return { server, base, store, close: () => { server.close(); store.close(); rmSync(dir, { recursive: true, force: true }) } }
}

async function req(base, path, { method = 'GET', headers = {}, body, rawBody } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : rawBody ? { body: rawBody } : {}),
  })
  const ct = res.headers.get('content-type') || ''
  return {
    status: res.status,
    headers: res.headers,
    body: ct.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()),
  }
}

const baseInput = (over = {}) => ({
  title: '真实音频测试文章',
  summary: '用于验证真实音频链路',
  content: '正文',
  section: 'world',
  displayMode: 'standard_article',
  cover: 'https://example.com/cover.png',
  accent: '#e8e0d4',
  readMinutes: 3,
  sourceInfo: { name: '测试来源', url: 'https://example.com/src', copyrightNote: '测试授权' },
  sources: [],
  tags: ['测试'],
  previewSegments: [{ type: 'text', text: '预览' }],
  bodyBlocks: [{ type: 'paragraph', text: '这是一段用于语音合成的正文内容。' }],
  ...over,
})

test('R1：授权背景音乐返回真实 MP3 字节流，非占位地址', async () => {
  const s = makeServer()
  try {
    const r = await req(s.base, LICENSED_BGM_URL)
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('content-type'), 'audio/mpeg')
    assert.equal(r.headers.get('accept-ranges'), 'bytes')
    assert.ok(Number(r.headers.get('content-length')) > 100_000)
    const bytes = r.body
    assert.ok(Buffer.isBuffer(bytes))
    assert.equal(detectAudioFormat(bytes)?.ext, 'mp3')
    assert.equal(bytes.length, Number(r.headers.get('content-length')))
    // 与源文件逐字节一致
    const src = readFileSync(join(process.cwd(), 'apps/server/assets/bgm-licensed-001.mp3'))
    assert.equal(bytes.compare(src), 0)
  } finally { s.close() }
})

test('R2：支持 HTTP Range 206 分段读取，非法范围返回 416', async () => {
  const s = makeServer()
  try {
    const full = await req(s.base, LICENSED_BGM_URL)
    const total = full.body.length
    const r = await req(s.base, LICENSED_BGM_URL, { headers: { Range: 'bytes=0-1023' } })
    assert.equal(r.status, 206)
    assert.equal(r.headers.get('content-range'), `bytes 0-1023/${total}`)
    assert.equal(r.body.length, 1024)
    assert.equal(r.body.compare(full.body.subarray(0, 1024)), 0)
    const tail = await req(s.base, LICENSED_BGM_URL, { headers: { Range: 'bytes=100-' } })
    assert.equal(tail.status, 206)
    assert.equal(tail.body.length, total - 100)
    const bad = await req(s.base, LICENSED_BGM_URL, { headers: { Range: `bytes=${total}-` } })
    assert.equal(bad.status, 416)
    assert.equal(bad.headers.get('content-range'), `bytes */${total}`)
  } finally { s.close() }
})

test('R3：音频上传校验真实文件头与来源授权说明，拒绝文本冒充', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    const id = created.body.data.id
    const fake = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: ADMIN,
      body: { articleId: id, kind: 'audio', filename: 'fake.mp3', mimeType: 'audio/mpeg', dataBase64: Buffer.from('not an audio file at all').toString('base64'), sourceNote: '测试来源' },
    })
    assert.equal(fake.status, 400)
    assert.equal(fake.body.meta.code, 'INVALID_AUDIO_FILE')

    const noLicense = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: ADMIN,
      body: { articleId: id, kind: 'audio', filename: 'real.mp3', mimeType: 'audio/mpeg', dataBase64: readFileSync(join(process.cwd(), 'apps/server/assets/bgm-licensed-001.mp3')).toString('base64') },
    })
    assert.equal(noLicense.status, 422)
    assert.equal(noLicense.body.meta.code, 'AUDIO_LICENSE_REQUIRED')

    const real = await req(s.base, '/api/admin/media/upload', {
      method: 'POST', headers: ADMIN,
      body: { articleId: id, kind: 'audio', filename: 'real.mp3', mimeType: 'audio/mpeg', dataBase64: readFileSync(join(process.cwd(), 'apps/server/assets/bgm-licensed-001.mp3')).toString('base64'), sourceNote: '用户提供授权音频' },
    })
    assert.equal(real.status, 200)
    const stream = await req(s.base, real.body.data.url)
    assert.equal(stream.status, 200)
    assert.equal(detectAudioFormat(stream.body)?.ext, 'mp3')
  } finally { s.close() }
})

test('R4：质检如实披露 realAudioReady，占位 TTS 不伪造真实音频', async () => {
  const s = makeServer()
  try {
    const created = await req(s.base, '/api/admin/articles', { method: 'POST', headers: ADMIN, body: baseInput() })
    const id = created.body.data.id
    await req(s.base, `/api/admin/articles/${id}/voice/generate`, { method: 'POST', headers: ADMIN })
    const q = await req(s.base, `/api/admin/articles/${id}/voice/quality`, { headers: ADMIN })
    assert.equal(q.body.data.passed, true) // 元数据质检兼容决策 D
    assert.equal(q.body.data.realAudioReady, false) // 但如实标注无真实音频
    const addrCheck = q.body.data.checks.find((c) => c.name === '音频资源地址')
    assert.ok(addrCheck.detail.includes('占位地址'))
  } finally { s.close() }
})

test('R5：能力状态接口如实披露配置，不伪造真实 TTS', async () => {
  const s = makeServer()
  try {
    const r = await req(s.base, '/api/admin/audio/capabilities', { headers: ADMIN })
    assert.equal(r.status, 200)
    assert.equal(r.body.data.realTtsConfigured, false)
    assert.equal(r.body.data.deepseekConfigured, false)
    assert.equal(r.body.data.licensedBgmUrl, LICENSED_BGM_URL)
    const bgm = await req(s.base, r.body.data.licensedBgmUrl)
    assert.equal(bgm.status, 200)
    assert.equal(detectAudioFormat(bgm.body)?.ext, 'mp3')
  } finally { s.close() }
})

test('R6：真实云 TTS 适配器未配置时明确占位并拒绝伪造', async () => {
  const adapter = createCloudTtsAdapter({ provider: '', baseUrl: '', apiKey: '', model: '', voice: '' })
  assert.equal(adapter.isPlaceholder, true)
  await assert.rejects(() => adapter.synthesize([{ type: 'paragraph', text: '测试' }]), /未配置/)
  assert.equal(isPlaceholderAudioUrl('https://example.invalid/mock-tts-audio.mp3'), true)
  assert.equal(isPlayableAudioUrl(LICENSED_BGM_URL), true)
  assert.equal(isPlayableAudioUrl('https://example.invalid/mock-bg-audio.mp3'), false)
})
