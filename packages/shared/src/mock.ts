/**
 * 【模拟数据 / MOCK DATA】
 * 所有条目均为工程骨架演示用的占位内容，非真实资讯、非真实来源、非产品正式内容。
 * 服务端以 DATA_SOURCE=mock 明确标注来源；严禁作为真实内容对外呈现。
 */
import type { Article, SectionMeta, AuthUser } from './types.js'

export const MOCK_SECTIONS: SectionMeta[] = [
  { key: 'world', title: '看看世界', subtitle: '海外信息 · 全球视野', order: 1 },
  { key: 'worth', title: '值得关注', subtitle: '高价值筛选 · 事实核验', order: 2 },
  { key: 'behind', title: '看懂背后', subtitle: '商业 · 经济 · 科技逻辑', order: 3 },
  { key: 'angle', title: '换个角度', subtitle: '思维拓展 · 认知提升', order: 4 },
]

export const MOCK_ARTICLES: Article[] = [
  {
    id: 'demo-001',
    title: '【示例】全球供应链变化的多视角观察',
    summary: '此为骨架演示占位内容，用于验证精选卡片、列表与详情页的数据流，不代表真实资讯。',
    section: 'world',
    tags: ['示例', '全球'],
    readMinutes: 8,
    source: '模拟数据源',
    publishedAt: '2026-12-22',
    isFeatured: true,
    isTodayBrief: true,
    accent: '#3b5bdb',
  },
  {
    id: 'demo-002',
    title: '【示例】如何筛选高价值信息',
    summary: '示例条目，用于验证「值得关注」板块的筛选与展示逻辑。',
    section: 'worth',
    tags: ['示例', '信息筛选'],
    readMinutes: 5,
    source: '模拟数据源',
    publishedAt: '2026-12-22',
    isTodayBrief: true,
    accent: '#2f9e44',
  },
  {
    id: 'demo-003',
    title: '【示例】订阅制背后的商业逻辑',
    summary: '示例条目，用于验证「看懂背后」板块与详情页路由。',
    section: 'behind',
    tags: ['示例', '商业'],
    readMinutes: 7,
    source: '模拟数据源',
    publishedAt: '2026-12-21',
    isTodayBrief: true,
    accent: '#e8590c',
  },
  {
    id: 'demo-004',
    title: '【示例】关于「效率」的另一种思考',
    summary: '示例条目，用于验证「换个角度」板块与知识库收藏流程。',
    section: 'angle',
    tags: ['示例', '认知'],
    readMinutes: 4,
    source: '模拟数据源',
    publishedAt: '2026-12-21',
    accent: '#7048e8',
  },
]

/** 演示账号，仅用于本地 mock 登录流程验证，密码见 .env.example（非真实凭据） */
export const MOCK_USERS: AuthUser[] = [
  { id: 'u-1', username: 'admin', displayName: '演示管理员', role: 'admin' },
  { id: 'u-2', username: 'editor', displayName: '演示编辑', role: 'editor' },
]
