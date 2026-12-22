import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
  for (const key of ['adminArticleAction', 'adminAuditLogs', 'articleRelated', 'RejectRequest']) {
    assert.ok(contracts.includes(key), `缺少契约 ${key}`)
  }
  const types = readFileSync(new URL('../src/types.ts', import.meta.url), 'utf8')
  for (const key of ['PublishStatus', 'ArticleSourceInfo', 'AuditLog', 'Paged', 'PUBLISH_TRANSITIONS', 'STATUS_LABELS']) {
    assert.ok(types.includes(key), `缺少类型 ${key}`)
  }
})

test('设计 token 为可配置 CSS 变量且标注暂定 B 探索基线', () => {
  const css = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8')
  assert.ok(css.includes('--gka-primary'))
  assert.ok(css.includes('--gka-font-serif'))
  assert.ok(css.includes('非最终品牌视觉定稿'))
})
