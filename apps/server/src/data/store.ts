/**
 * 显式标注的 mock 数据访问层。
 * 当前所有数据来自 @gka/shared 的 MOCK_* 常量；接入真实数据库时替换本模块实现即可，
 * 响应中的 meta.source 会随 DATA_SOURCE 变化，绝不把模拟数据伪装成真实数据。
 */
import {
  MOCK_ARTICLES,
  MOCK_SECTIONS,
  MOCK_USERS,
  type Article,
  type SectionMeta,
  type AuthUser,
} from '@gka/shared'

export function listSections(): SectionMeta[] {
  return [...MOCK_SECTIONS].sort((a, b) => a.order - b.order)
}

export function listArticles(filter: {
  section?: string
  featured?: boolean
  today?: boolean
} = {}): Article[] {
  return MOCK_ARTICLES.filter((a) => {
    if (filter.section && a.section !== filter.section) return false
    if (filter.featured && !a.isFeatured) return false
    if (filter.today && !a.isTodayBrief) return false
    return true
  })
}

export function getArticleById(id: string): Article | undefined {
  return MOCK_ARTICLES.find((a) => a.id === id)
}

export function findUser(username: string, password: string): AuthUser | undefined {
  if (password !== 'change-me') return undefined
  return MOCK_USERS.find((u) => u.username === username)
}
