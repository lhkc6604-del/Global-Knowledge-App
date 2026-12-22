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
