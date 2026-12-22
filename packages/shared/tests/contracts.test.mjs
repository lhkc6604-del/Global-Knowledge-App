import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { API_PATHS, audioPublishError, MOCK_ARTICLES } from '../dist/index.js'

test('共享契约包含四导航与四内容板块的关键路径', () => {
  const src = readFileSync(new URL('../src/contracts.ts', import.meta.url), 'utf8')
  for (const key of ['health', 'sections', 'articles', 'authLogin', 'adminOverview']) {
    assert.ok(src.includes(key), `缺少契约路径 ${key}`)
  }
})

test('共享类型声明了数据来源标注字段，禁止把模拟数据伪装成真实数据', () => {
  const src = readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8')
  assert.ok(src.includes("source: 'mock' | 'real'"))
})

test('阶段二契约包含发布工作流、信息源、审计与分页定义', () => {
  const contracts = readFileSync(new URL('../src/contracts.ts', import.meta.url), 'utf8')
  for (const key of ['adminArticleAction', 'adminAuditLogs', 'RejectRequest']) {
    assert.ok(contracts.includes(key), `缺少契约 ${key}`)
  }
  const types = readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8')
  for (const key of ['PublishStatus', 'ArticleSourceInfo', 'AuditLog', 'Paged', 'PUBLISH_TRANSITIONS', 'STATUS_LABELS']) {
    assert.ok(types.includes(key), `缺少类型 ${key}`)
  }
})

test('阶段三 SPEC：移除相关推荐契约，禁止社交/推荐接口', () => {
  const contracts = readFileSync(new URL('../src/contracts.ts', import.meta.url), 'utf8')
  assert.ok(!contracts.includes('articleRelated'), '不得保留相关推荐接口')
  assert.ok(!contracts.includes('/related'), '不得保留相关推荐路径')
  assert.equal(API_PATHS.articleRelatedPattern, undefined)
  assert.equal(API_PATHS.articleRelated, undefined)
})

test('阶段三 SPEC：内容模型包含三层体验字段且无社交字段', () => {
  const types = readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8')
  for (const key of ['previewSegments', 'backgroundAudio', 'bodyBlocks', 'sources', 'authorized']) {
    assert.ok(types.includes(key), `缺少模型字段 ${key}`)
  }
  for (const banned of ['likeCount', 'liked', 'followers', 'authorAvatar', 'relatedArticles']) {
    assert.ok(!types.includes(banned), `不得包含社交/推荐字段 ${banned}`)
  }
  for (const block of ['paragraph', 'heading', 'image', 'highlight', 'quote', 'data', 'source']) {
    assert.ok(types.includes(`'${block}'`), `bodyBlocks 缺少内容块类型 ${block}`)
  }
})

test('阶段三 SPEC：示例文章具备完整结构化内容', () => {
  assert.ok(MOCK_ARTICLES.length >= 4)
  for (const a of MOCK_ARTICLES) {
    assert.ok(a.previewSegments.length > 0, `${a.id} 缺少动态预览分段`)
    assert.ok(a.bodyBlocks.length > 0, `${a.id} 缺少结构化正文`)
    assert.ok(a.sources.length > 0, `${a.id} 缺少信息来源`)
    assert.ok(a.summary.length > 20, `${a.id} 卡片摘要过短`)
    assert.equal(a.author, undefined, '不得包含作者社交字段')
  }
})

test('阶段三 SPEC：背景音频授权门禁拒绝未授权/无来源音频', () => {
  assert.equal(audioPublishError(undefined), null)
  const good = { url: 'https://cdn.example.invalid/a.mp3', source: '自有', license: 'CC0', authorized: true }
  assert.equal(audioPublishError(good), null)
  assert.ok(audioPublishError({ ...good, authorized: false }))
  assert.ok(audioPublishError({ ...good, source: '' }))
  assert.ok(audioPublishError({ ...good, license: '' }))
  assert.ok(audioPublishError({ ...good, url: 'javascript:alert(1)' }))
  assert.ok(audioPublishError({ ...good, sizeBytes: 21 * 1024 * 1024 }))
})

test('设计 token 为可配置 CSS 变量且标注暂定 B 探索基线', () => {
  const css = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8')
  assert.ok(css.includes('--gka-primary'))
  assert.ok(css.includes('--gka-font-serif'))
  assert.ok(css.includes('非最终品牌视觉定稿'))
})
