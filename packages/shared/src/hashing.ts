/**
 * 正文规范化哈希（第五阶段，前后端唯一事实来源）。
 * 用途：文章正文变更后 contentHash 变化 → 旧语音版本失效 → 重新生成并校验一致 → 才允许同步/发布。
 * 约束：纯函数、零外部依赖，浏览器（H5/后台）与 Node（服务端）结果完全一致。
 */
import type { Article, BodyBlock, PreviewSegment, ArticleSourceRef } from './types.js'

/** 稳定序列化：对象键按字典序排序，保证字段顺序不影响哈希 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj).sort()
  return `{${keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(',')}}`
}

/** 双 32 位 FNV-1a 变体，输出 16 位十六进制，碰撞概率对演示规模足够低 */
export function hashString(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 0x01000193) >>> 0
    h2 ^= c + i
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

/** 参与朗读与展示一致性的正文字段（不含状态/时间/审计/背景音乐等元数据） */
export interface HashableContent {
  title: string
  summary: string
  bodyBlocks: BodyBlock[]
  previewSegments: PreviewSegment[]
  sources: ArticleSourceRef[]
}

export function computeContentHash(content: HashableContent): string {
  return hashString(stableStringify({
    title: content.title,
    summary: content.summary,
    bodyBlocks: content.bodyBlocks,
    previewSegments: content.previewSegments,
    sources: content.sources,
  }))
}

export function articleContentHash(article: Article): string {
  return computeContentHash(article)
}

/** 校验语音版本与正文版本是否一致（第五阶段发布门禁与同步前置条件） */
export function isVoiceConsistent(article: Article): boolean {
  return (
    article.contentHash.length > 0 &&
    article.audioReading.status === 'ready' &&
    article.audioReading.contentHash === article.contentHash
  )
}
