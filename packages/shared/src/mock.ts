/**
 * 【模拟数据 / MOCK DATA】
 * 所有条目均为工程骨架演示用的占位内容，非真实资讯、非真实来源、非产品正式内容。
 * 服务端以 DATA_SOURCE=mock 明确标注来源；严禁作为真实内容对外呈现。
 * 阶段三：按 docs/CONTENT_EXPERIENCE_SPEC.md 提供 previewSegments / bodyBlocks / sources，
 * 供「固定卡片 → 动态展示 → 完整阅读」三层体验与后台编辑流程演练。
 */
import type { Article, AuditLog, SectionMeta, AuthUser, AudioReadingSegment, BodyBlock, DisplayMode } from './types.js'
import { computeContentHash } from './hashing.js'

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

/**
 * 授权背景音乐：使用产品负责人提供的真实音频文件（audio.mp3，约 31 秒）。
 * 由服务端作为媒体资产落盘并通过 /api/media/bgm-licensed-001/file 提供真实字节流（支持 Range）。
 * 授权说明按负责人拍板记为「用户提供授权音频」，具体授权范围以负责人确认为准。
 */
const DEMO_AUDIO = {
  url: '/api/media/bgm-licensed-001/file',
  title: '授权背景音乐（audio.mp3）',
  source: '产品负责人提供的本地授权音频文件 audio.mp3',
  license: '用户提供授权音频（具体授权范围以负责人确认为准）',
  authorized: true,
  mimeType: 'audio/mpeg',
}

type BaseArticle = Omit<Article, 'displayMode' | 'contentHash' | 'audioReading' | 'syncStatus' | 'syncAt'>

const BASE_ARTICLES: BaseArticle[] = [
  {
    id: 'demo-001',
    title: '【示例】全球供应链变化的多视角观察',
    summary: '从港口、制造与消费三个环节切入，理解一次供应链调整如何层层传导到日常价格。本条为流程演示占位内容，用于验证固定卡片、动态展示与完整阅读三层结构。',
    content: '理解供应链，关键是看清「成本、时间、不确定性」三者的权衡。本条为【示例】占位正文，用于验证排版与链路。',
    previewSegments: [
      { type: 'text', text: '一件商品抵达手中之前，往往跨越了数十个环节。' },
      { type: 'text', text: '港口吞吐、零部件库存、运输时效，任何一处波动都会被放大。' },
      { type: 'text', text: '从三个视角拆解，才能看清变化背后的传导路径。' },
      { type: 'text', text: '点击「阅读全文」，查看完整的结构化图文与信息来源。' },
    ],
    backgroundAudio: DEMO_AUDIO,
    bodyBlocks: [
      { type: 'paragraph', text: '【示例正文】本条为工程演示占位内容，用于验证详情页的图文混排、来源说明与收藏分享交互，不代表任何真实资讯或观点。' },
      { type: 'heading', text: '一、为什么供应链容易「牵一发动全身」' },
      { type: 'paragraph', text: '现代制造高度依赖分工与准时交付。当某个节点出现延迟，下游往往没有足够缓冲，只能以更高成本寻找替代方案，最终体现在交付周期与价格上。' },
      { type: 'highlight', title: '核心概念', text: '「牛鞭效应」：终端需求的小幅波动，沿供应链逐级放大为上游的大幅订单起伏。' },
      { type: 'heading', text: '二、三个观察视角' },
      { type: 'data', title: '示意指标（非真实数据）', items: [
        { label: '观察维度', value: '库存周转 / 交付时效 / 运输成本' },
        { label: '传导方向', value: '上游供给 → 中游制造 → 终端消费' },
      ], note: '以上为排版演示占位数据，非真实统计。' },
      { type: 'quote', text: '真正值得关注的，往往不是单一事件，而是事件之间的连接方式。', attribution: '【示例】占位引用' },
      {
        type: 'chart',
        chartType: 'bar',
        title: '示意：三环节受波动影响程度（非真实数据）',
        data: [
          { label: '港口吞吐', value: 62 },
          { label: '零部件库存', value: 48 },
          { label: '运输时效', value: 71 },
        ],
        caliber: '示例相对指数（0-100）',
        unit: '指数点',
        timeRange: '【示例】占位区间',
        sourceNote: '【示例】占位数据，非真实统计，仅用于演示信息图表块与朗读替代描述',
        altText: '示意图表显示三个环节受波动影响的相对指数：港口吞吐 62、零部件库存 48、运输时效 71，均为占位数据，非真实统计。',
      },
      { type: 'paragraph', text: '在真实编辑流程中，正文会围绕一个明确问题展开，给出背景、证据与不同视角，并逐条标注可核验的信息来源。当前内容仅作结构与链路验证。' },
    ],
    sources: [
      { label: '【示例】占位参考资料 A', url: 'https://example.invalid/ref-a', note: '仅用于演示来源展示，非真实链接' },
      { label: '【示例】占位参考资料 B', note: '仅用于演示无链接来源条目' },
    ],
    section: 'world',
    tags: ['示例', '全球'],
    readMinutes: 8,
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
    summary: '面对海量内容，用「来源可核验、证据可追溯、观点可区分」三把尺子做快速判断。本条为流程演示占位内容，用于验证「值得关注」板块与收藏链路。',
    content: '筛选高价值信息，先看来源，再看证据，最后区分事实与观点。本条为【示例】占位正文。',
    previewSegments: [
      { type: 'text', text: '信息很多，但值得花时间读的并不多。' },
      { type: 'text', text: '先问来源是否可核验，再问证据是否可追溯。' },
      { type: 'text', text: '最后，把事实陈述和观点表达分开。' },
      { type: 'text', text: '点击「阅读全文」查看完整方法。' },
    ],
    bodyBlocks: [
      { type: 'paragraph', text: '【示例正文】本条为工程演示占位内容，用于验证「值得关注」板块的列表筛选、动态展示、完整阅读与收藏入口。' },
      { type: 'heading', text: '三把尺子' },
      { type: 'paragraph', text: '第一，看来源是否明确、是否可回溯到原始出处；第二，看关键论断是否附带可核验的数据或材料；第三，区分「发生了什么」与「作者认为意味着什么」。' },
      { type: 'highlight', text: '一个实用习惯：先读来源与参考资料，再决定是否读完全文。' },
      { type: 'paragraph', text: '当前内容仅作排版与链路验证，不代表真实资讯或方法论主张。' },
    ],
    sources: [
      { label: '【示例】占位参考资料', url: 'https://example.invalid/ref-b', note: '非真实链接' },
    ],
    section: 'worth',
    tags: ['示例', '信息筛选'],
    readMinutes: 5,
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
    summary: '从一次性交易到持续关系，订阅制改变了收入结构与用户预期。本条为流程演示占位内容，用于验证「看懂背后」板块与详情页路由。',
    content: '订阅制的核心是把一次性收入转为可预期的持续收入，代价是长期交付压力。本条为【示例】占位正文。',
    previewSegments: [
      { type: 'text', text: '为什么越来越多软件选择按月收费？' },
      { type: 'text', text: '收入从「一次买卖」变成「持续关系」。' },
      { type: 'text', text: '稳定现金流的背后，是持续交付的承诺。' },
      { type: 'text', text: '点击「阅读全文」查看结构化拆解。' },
    ],
    bodyBlocks: [
      { type: 'paragraph', text: '【示例正文】本条为工程演示占位内容，用于验证「看懂背后」板块的动态展示、完整正文与来源说明。' },
      { type: 'heading', text: '收入结构的变化' },
      { type: 'paragraph', text: '订阅制让企业更容易预测未来收入，也把关注点从「拉新成交」转向「留存与续费」。这要求产品长期保持可感知的价值。' },
      { type: 'data', title: '示意对比（非真实数据）', items: [
        { label: '一次性交易', value: '收入集中于成交时点' },
        { label: '订阅制', value: '收入随续费周期平稳释放' },
      ] },
      { type: 'paragraph', text: '当前内容仅作结构与链路验证，不代表真实商业分析。' },
    ],
    sources: [
      { label: '【示例】占位参考资料', note: '非真实来源' },
    ],
    section: 'behind',
    tags: ['示例', '商业'],
    readMinutes: 7,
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
    summary: '效率不只是做得更快，更是把注意力放在真正重要的事上。本条为流程演示占位内容，用于验证「换个角度」板块与知识库收藏流程。',
    content: '有时慢下来反而更高效，因为减少了返工与误判。本条为【示例】占位正文。',
    previewSegments: [
      { type: 'text', text: '我们常把效率等同于速度。' },
      { type: 'text', text: '但如果方向错了，越快偏离越远。' },
      { type: 'text', text: '也许效率首先关乎「选择做什么」。' },
      { type: 'text', text: '点击「阅读全文」进入完整阅读。' },
    ],
    bodyBlocks: [
      { type: 'paragraph', text: '【示例正文】本条为工程演示占位内容，用于验证收藏持久化与「我的知识库」展示链路。' },
      { type: 'heading', text: '重新定义效率' },
      { type: 'paragraph', text: '把效率只看作单位时间产出，容易鼓励仓促决策。若把「减少无效返工」也计入，适当放慢反而可能提升整体质量。' },
      { type: 'quote', text: '先确认在做正确的事，再考虑把它做得更快。' },
      { type: 'paragraph', text: '当前内容仅作结构与链路验证，不代表真实观点。' },
    ],
    sources: [
      { label: '【示例】占位参考资料', note: '非真实来源' },
    ],
    section: 'angle',
    tags: ['示例', '认知'],
    readMinutes: 4,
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

/**
 * 第五阶段派生：为每篇示例文章补齐展示形式、正文哈希与就绪一致的 AI 朗读资源。
 * - 展示形式：demo-002 / demo-004 为普通图文，demo-001 / demo-003 为动态图文（覆盖两种形式）
 * - audioReading.segments 由正式正文块派生，contentHash 由 computeContentHash 计算，
 *   保证「语音版本 === 正文版本」，满足发布门禁与同步前置条件。
 */
const DEMO_DISPLAY_MODE: Record<string, DisplayMode> = {
  'demo-001': 'dynamic_article',
  'demo-002': 'standard_article',
  'demo-003': 'dynamic_article',
  'demo-004': 'standard_article',
}

function deriveVoiceSegments(blocks: BodyBlock[]): AudioReadingSegment[] {
  const segments: AudioReadingSegment[] = []
  let cursor = 0
  blocks.forEach((b, blockIndex) => {
    let text = ''
    switch (b.type) {
      case 'paragraph':
      case 'heading':
      case 'highlight':
      case 'quote':
      case 'source':
        text = b.text
        break
      case 'data':
        text = [b.title, ...b.items.map((x) => `${x.label} ${x.value}`), b.note].filter(Boolean).join(' ')
        break
      case 'chart':
        text = b.altText
        break
      case 'image':
        text = [b.alt, b.caption].filter(Boolean).join(' ')
        break
    }
    if (!text) return
    const startMs = cursor
    cursor += Math.max(1200, text.length * 180)
    segments.push({ blockIndex, text, startMs, endMs: cursor })
  })
  return segments
}

export const MOCK_ARTICLES: Article[] = BASE_ARTICLES.map((base) => {
  const contentHash = computeContentHash(base)
  const segments = deriveVoiceSegments(base.bodyBlocks)
  return {
    ...base,
    displayMode: DEMO_DISPLAY_MODE[base.id] || 'standard_article',
    contentHash,
    audioReading: {
      status: 'ready',
      contentHash,
      audioUrl: 'https://example.invalid/mock-tts-audio.mp3',
      segments,
      durationMs: segments.length ? segments[segments.length - 1].endMs : 0,
      version: 1,
      updatedAt: base.updatedAt,
    },
    syncStatus: 'synced',
    syncAt: base.publishedAt,
  }
})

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
