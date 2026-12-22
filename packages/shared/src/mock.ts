/**
 * 【模拟数据 / MOCK DATA】
 * 所有条目均为工程骨架演示用的占位内容，非真实资讯、非真实来源、非产品正式内容。
 * 服务端以 DATA_SOURCE=mock 明确标注来源；严禁作为真实内容对外呈现。
 * 阶段二（Issue #4）：补齐正文、信息源、发布状态与时间戳，供端到端发布闭环演练。
 */
import type { Article, AuditLog, SectionMeta, AuthUser } from './types.js'

export const MOCK_SECTIONS: SectionMeta[] = [
  { key: 'world', title: '看看世界', subtitle: '海外信息 · 全球视野', order: 1 },
  { key: 'worth', title: '值得关注', subtitle: '高价值筛选 · 事实核验', order: 2 },
  { key: 'behind', title: '看懂背后', subtitle: '商业 · 经济 · 科技逻辑', order: 3 },
  { key: 'angle', title: '换个角度', subtitle: '思维拓展 · 认知提升', order: 4 },
]

const DEMO_SOURCE = {
  name: '模拟数据源',
  url: 'https://example.invalid/mock-source',
  copyrightNote: '【示例】占位信息源，仅用于流程演示，非真实来源，无授权内容',
}

const DEMO_CONTENT_PREFIX =
  '【示例正文】本段为工程演示占位文本，用于验证详情页的正文排版、来源说明、发布时间与相关内容的完整展示，不代表任何真实资讯或观点。'

export const MOCK_ARTICLES: Article[] = [
  {
    id: 'demo-001',
    title: '【示例】全球供应链变化的多视角观察',
    summary: '此为骨架演示占位内容，用于验证精选卡片、列表与详情页的数据流，不代表真实资讯。',
    content: `${DEMO_CONTENT_PREFIX}\n\n在真实的编辑流程中，正文将围绕一个明确的问题展开，提供背景、证据与不同视角，并标注可核验的信息来源。当前内容仅作排版与链路验证。`,
    section: 'world',
    tags: ['示例', '全球'],
    readMinutes: 8,
    author: '演示编辑部',
    sourceInfo: DEMO_SOURCE,
    source: DEMO_SOURCE.name,
    status: 'published',
    createdAt: '2026-12-20T09:00:00.000Z',
    updatedAt: '2026-12-22T08:00:00.000Z',
    publishedAt: '2026-12-22T08:00:00.000Z',
    createdBy: '演示编辑',
    updatedBy: '演示管理员',
    isFeatured: true,
    isTodayBrief: true,
    accent: '#8c3b2b',
  },
  {
    id: 'demo-002',
    title: '【示例】如何筛选高价值信息',
    summary: '示例条目，用于验证「值得关注」板块的筛选与展示逻辑。',
    content: `${DEMO_CONTENT_PREFIX}\n\n本条目用于验证「值得关注」板块的列表筛选、搜索命中和收藏入口。`,
    section: 'worth',
    tags: ['示例', '信息筛选'],
    readMinutes: 5,
    author: '演示编辑部',
    sourceInfo: DEMO_SOURCE,
    source: DEMO_SOURCE.name,
    status: 'published',
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-22T08:10:00.000Z',
    publishedAt: '2026-12-22T08:10:00.000Z',
    createdBy: '演示编辑',
    updatedBy: '演示管理员',
    isTodayBrief: true,
    accent: '#3d5a4c',
  },
  {
    id: 'demo-003',
    title: '【示例】订阅制背后的商业逻辑',
    summary: '示例条目，用于验证「看懂背后」板块与详情页路由。',
    content: `${DEMO_CONTENT_PREFIX}\n\n本条目用于验证「看懂背后」板块的详情页正文、来源说明与相关推荐。`,
    section: 'behind',
    tags: ['示例', '商业'],
    readMinutes: 7,
    author: '演示编辑部',
    sourceInfo: DEMO_SOURCE,
    source: DEMO_SOURCE.name,
    status: 'published',
    createdAt: '2026-12-19T11:00:00.000Z',
    updatedAt: '2026-12-21T09:00:00.000Z',
    publishedAt: '2026-12-21T09:00:00.000Z',
    createdBy: '演示编辑',
    updatedBy: '演示管理员',
    isTodayBrief: true,
    accent: '#7a5a2e',
  },
  {
    id: 'demo-004',
    title: '【示例】关于「效率」的另一种思考',
    summary: '示例条目，用于验证「换个角度」板块与知识库收藏流程。',
    content: `${DEMO_CONTENT_PREFIX}\n\n本条目用于验证收藏持久化与「我的知识库」展示链路。`,
    section: 'angle',
    tags: ['示例', '认知'],
    readMinutes: 4,
    author: '演示编辑部',
    sourceInfo: DEMO_SOURCE,
    source: DEMO_SOURCE.name,
    status: 'published',
    createdAt: '2026-12-19T12:00:00.000Z',
    updatedAt: '2026-12-21T09:20:00.000Z',
    publishedAt: '2026-12-21T09:20:00.000Z',
    createdBy: '演示编辑',
    updatedBy: '演示管理员',
    accent: '#4c4668',
  },
]

export const MOCK_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-seed-001',
    timestamp: '2026-12-22T08:00:00.000Z',
    actor: '演示管理员',
    actorRole: 'admin',
    action: 'approve',
    articleId: 'demo-001',
    articleTitle: '【示例】全球供应链变化的多视角观察',
    detail: '审核通过并发布（初始化示例数据）',
  },
]

/** 演示账号，仅用于本地 mock 登录流程验证，密码见 .env.example（非真实凭据） */
export const MOCK_USERS: AuthUser[] = [
  { id: 'u-1', username: 'admin', displayName: '演示管理员', role: 'admin' },
  { id: 'u-2', username: 'editor', displayName: '演示编辑', role: 'editor' },
]
