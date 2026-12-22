/**
 * 服务端输入校验与统一错误定义（Issue #4 / 阶段三 SPEC）。
 * 所有管理端写操作均经此校验，防止非法字段、越权状态流转、空白必填项与未授权音频发布。
 */
import {
  audioPublishError,
  type ArticleInput,
  type ArticleSourceRef,
  type BackgroundAudio,
  type BodyBlock,
  type ChartType,
  type DisplayMode,
  type PreviewSegment,
  type SectionKey,
} from '@gka/shared'

/** 流转动作（不含 create/update，它们是直接写操作） */
export type TransitionAction = 'submit' | 'approve' | 'reject' | 'withdraw'

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'REASON_REQUIRED'
  | 'AUDIO_LICENSE_REQUIRED'
  | 'INVALID_AUDIO_FILE'
  | 'PUBLISH_GATE_FAILED'
  | 'VOICE_NOT_READY'
  | 'TTS_UNAVAILABLE'

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

const SECTION_KEYS: SectionKey[] = ['world', 'worth', 'behind', 'angle']
const ACTIONS: TransitionAction[] = ['submit', 'approve', 'reject', 'withdraw']
const ACCENTS = ['#8c3b2b', '#3d5a4c', '#7a5a2e', '#4c4668']
const BLOCK_TYPES = ['paragraph', 'heading', 'image', 'highlight', 'quote', 'data', 'source', 'chart']
const DISPLAY_MODES: DisplayMode[] = ['standard_article', 'dynamic_article']
const CHART_TYPES: ChartType[] = ['bar', 'line', 'pie', 'map', 'timeline', 'flow', 'compare']

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

function isHttpOrStaticPath(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('/')
}

function validatePreviewSegments(raw: unknown): PreviewSegment[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', '动态预览段落 previewSegments 至少包含 1 段')
  }
  if (raw.length > 40) {
    throw new AppError(400, 'VALIDATION_ERROR', '动态预览段落不得超过 40 段')
  }
  return raw.map((item, i) => {
    if (!item || typeof item !== 'object') {
      throw new AppError(400, 'VALIDATION_ERROR', `动态预览第 ${i + 1} 段格式非法`)
    }
    const seg = item as Record<string, unknown>
    if (seg.type === 'text') {
      const text = str(seg.text)
      if (text.length < 1 || text.length > 600) {
        throw new AppError(400, 'VALIDATION_ERROR', `动态预览第 ${i + 1} 段文字需为 1~600 字符`)
      }
      return { type: 'text' as const, text }
    }
    if (seg.type === 'image') {
      const url = str(seg.url)
      if (!isHttpOrStaticPath(url)) {
        throw new AppError(400, 'VALIDATION_ERROR', `动态预览第 ${i + 1} 张图片 URL 非法`)
      }
      return {
        type: 'image' as const,
        url,
        ...(str(seg.alt) ? { alt: str(seg.alt) } : {}),
        ...(str(seg.caption) ? { caption: str(seg.caption) } : {}),
      }
    }
    throw new AppError(400, 'VALIDATION_ERROR', `动态预览第 ${i + 1} 段类型不支持`)
  })
}

function validateBodyBlocks(raw: unknown): BodyBlock[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', '正文 bodyBlocks 至少包含 1 个内容块')
  }
  if (raw.length > 200) {
    throw new AppError(400, 'VALIDATION_ERROR', '正文内容块不得超过 200 个')
  }
  return raw.map((item, i) => {
    if (!item || typeof item !== 'object') {
      throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 块格式非法`)
    }
    const b = item as Record<string, unknown>
    const type = str(b.type)
    if (!BLOCK_TYPES.includes(type)) {
      throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 块类型不支持`)
    }
    switch (type) {
      case 'paragraph': {
        const text = str(b.text)
        if (text.length < 1 || text.length > 6000) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 段文字过长或为空`)
        return { type: 'paragraph' as const, text }
      }
      case 'heading': {
        const text = str(b.text)
        if (text.length < 1 || text.length > 200) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个标题过长或为空`)
        return { type: 'heading' as const, text, level: b.level === 3 ? 3 : 2 }
      }
      case 'image': {
        const url = str(b.url)
        if (!isHttpOrStaticPath(url)) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 张图片 URL 非法`)
        return { type: 'image' as const, url, ...(str(b.alt) ? { alt: str(b.alt) } : {}), ...(str(b.caption) ? { caption: str(b.caption) } : {}) }
      }
      case 'highlight': {
        const text = str(b.text)
        if (text.length < 1 || text.length > 2000) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个重点卡片内容过长或为空`)
        return { type: 'highlight' as const, ...(str(b.title) ? { title: str(b.title) } : {}), text }
      }
      case 'quote': {
        const text = str(b.text)
        if (text.length < 1 || text.length > 2000) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 条引用内容过长或为空`)
        return { type: 'quote' as const, text, ...(str(b.attribution) ? { attribution: str(b.attribution) } : {}) }
      }
      case 'data': {
        const items = Array.isArray(b.items)
          ? b.items.map((x) => {
              const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
              return { label: str(r.label), value: str(r.value) }
            }).filter((x) => x.label && x.value).slice(0, 20)
          : []
        if (!items.length) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个数据块至少需 1 组标签/数值`)
        return { type: 'data' as const, ...(str(b.title) ? { title: str(b.title) } : {}), items, ...(str(b.note) ? { note: str(b.note) } : {}) }
      }
      case 'source': {
        const text = str(b.text)
        if (text.length < 1 || text.length > 1000) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 条来源引用过长或为空`)
        return { type: 'source' as const, text, ...(str(b.url) && isHttpOrStaticPath(str(b.url)) ? { url: str(b.url) } : {}) }
      }
      case 'chart': {
        const chartType = str(b.chartType) as ChartType
        if (!CHART_TYPES.includes(chartType)) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个信息图表类型不支持`)
        const sourceNote = str(b.sourceNote)
        const altText = str(b.altText)
        if (!sourceNote || sourceNote.length > 300) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个信息图表须填写数据来源说明`)
        if (!altText || altText.length > 1000) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个信息图表须填写朗读文字替代描述`)
        const imageUrl = str(b.imageUrl)
        if (imageUrl && !isHttpOrStaticPath(imageUrl)) throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个信息图表图片 URL 非法`)
        const data = Array.isArray(b.data)
          ? b.data.map((x) => {
              const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
              const label = str(r.label)
              const value = typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : str(r.value)
              return { label, value }
            }).filter((x) => x.label && (x.value !== '' && x.value !== null)).slice(0, 50)
          : []
        // 后台「图片与图表」以上传图表图片为主：图片化图表允许结构化 data 为空；否则至少需 1 行数据
        if (!imageUrl && !data.length) {
          throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 个信息图表须上传图表图片或至少填写 1 行数据`)
        }
        return {
          type: 'chart' as const,
          chartType,
          ...(str(b.title) ? { title: str(b.title) } : {}),
          ...(imageUrl ? { imageUrl } : {}),
          data,
          ...(str(b.caliber) ? { caliber: str(b.caliber) } : {}),
          ...(str(b.unit) ? { unit: str(b.unit) } : {}),
          ...(str(b.timeRange) ? { timeRange: str(b.timeRange) } : {}),
          sourceNote,
          altText,
          ...(str(b.note) ? { note: str(b.note) } : {}),
        }
      }
      default:
        throw new AppError(400, 'VALIDATION_ERROR', `正文第 ${i + 1} 块类型不支持`)
    }
  })
}

function validateSources(raw: unknown): ArticleSourceRef[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new AppError(400, 'VALIDATION_ERROR', 'sources 需为数组')
  if (raw.length > 30) throw new AppError(400, 'VALIDATION_ERROR', '信息来源不得超过 30 条')
  return raw.map((item, i) => {
    if (!item || typeof item !== 'object') throw new AppError(400, 'VALIDATION_ERROR', `信息来源第 ${i + 1} 条格式非法`)
    const s = item as Record<string, unknown>
    const label = str(s.label)
    if (label.length < 1 || label.length > 200) throw new AppError(400, 'VALIDATION_ERROR', `信息来源第 ${i + 1} 条名称必填`)
    const url = str(s.url)
    if (url && !isHttpOrStaticPath(url)) throw new AppError(400, 'VALIDATION_ERROR', `信息来源第 ${i + 1} 条 URL 非法`)
    return { label, ...(url ? { url } : {}), ...(str(s.note) ? { note: str(s.note) } : {}) }
  })
}

function validateBackgroundAudio(raw: unknown): BackgroundAudio | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw !== 'object') throw new AppError(400, 'VALIDATION_ERROR', '背景音乐配置格式非法')
  const a = raw as Record<string, unknown>
  const url = str(a.url)
  if (!isHttpOrStaticPath(url)) throw new AppError(400, 'VALIDATION_ERROR', '背景音乐 URL 需为 http/https 或站内路径')
  const sizeBytes = typeof a.sizeBytes === 'number' && Number.isFinite(a.sizeBytes) ? a.sizeBytes : undefined
  if (sizeBytes !== undefined && (sizeBytes <= 0 || sizeBytes > 20 * 1024 * 1024)) {
    throw new AppError(400, 'VALIDATION_ERROR', '背景音乐文件大小需在 1B~20MB 之间')
  }
  return {
    url,
    ...(str(a.title) ? { title: str(a.title) } : {}),
    source: str(a.source),
    license: str(a.license),
    authorized: a.authorized === true,
    ...(str(a.mimeType) ? { mimeType: str(a.mimeType) } : {}),
    ...(sizeBytes !== undefined ? { sizeBytes } : {}),
  }
}

/** 从正文块拼合纯文本，供搜索与兼容旧字段使用 */
export function blocksToPlainText(blocks: BodyBlock[]): string {
  return blocks.map((b) => {
    switch (b.type) {
      case 'paragraph':
      case 'heading':
      case 'highlight':
      case 'quote':
      case 'source':
        return b.text
      case 'data':
        return [b.title, ...b.items.map((x) => `${x.label} ${x.value}`), b.note].filter(Boolean).join(' ')
      case 'image':
        return [b.alt, b.caption].filter(Boolean).join(' ')
      case 'chart':
        return [b.title, b.altText, b.sourceNote].filter(Boolean).join(' ')
    }
  }).filter(Boolean).join('\n')
}

export function validateArticleInput(raw: unknown): ArticleInput {
  if (!raw || typeof raw !== 'object') {
    throw new AppError(400, 'VALIDATION_ERROR', '请求体必须是 JSON 对象')
  }
  const b = raw as Record<string, unknown>
  const title = str(b.title)
  const summary = str(b.summary)
  const displayMode = str(b.displayMode) as DisplayMode
  const section = str(b.section) as SectionKey
  const tags = Array.isArray(b.tags)
    ? b.tags.map((t) => str(t)).filter(Boolean).slice(0, 12)
    : []
  const readMinutes = Number(b.readMinutes)
  const sourceInfo = (b.sourceInfo && typeof b.sourceInfo === 'object'
    ? b.sourceInfo
    : {}) as Record<string, unknown>
  const sourceName = str(sourceInfo.name)
  const sourceUrl = str(sourceInfo.url)
  const copyrightNote = str(sourceInfo.copyrightNote)

  if (title.length < 2 || title.length > 120) {
    throw new AppError(400, 'VALIDATION_ERROR', '标题需为 2~120 个字符')
  }
  if (summary.length < 2 || summary.length > 400) {
    throw new AppError(400, 'VALIDATION_ERROR', '卡片摘要/导读需为 2~400 个字符')
  }
  if (!DISPLAY_MODES.includes(displayMode)) {
    throw new AppError(400, 'VALIDATION_ERROR', '展示形式必须且仅选一项：普通图文(standard_article) 或 动态图文(dynamic_article)')
  }
  if (!SECTION_KEYS.includes(section)) {
    throw new AppError(400, 'VALIDATION_ERROR', '所属板块不合法')
  }
  if (!Number.isInteger(readMinutes) || readMinutes < 1 || readMinutes > 120) {
    throw new AppError(400, 'VALIDATION_ERROR', '阅读时长需为 1~120 的整数（分钟）')
  }
  if (sourceName.length < 1 || sourceName.length > 100) {
    throw new AppError(400, 'VALIDATION_ERROR', '信息源名称必填（1~100 个字符）')
  }
  if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
    throw new AppError(400, 'VALIDATION_ERROR', '信息源 URL 需以 http:// 或 https:// 开头')
  }
  if (copyrightNote.length < 1 || copyrightNote.length > 300) {
    throw new AppError(400, 'VALIDATION_ERROR', '版权/授权备注必填（1~300 个字符）')
  }

  const previewSegments = validatePreviewSegments(b.previewSegments)
  const bodyBlocks = validateBodyBlocks(b.bodyBlocks)
  const sources = validateSources(b.sources)
  const backgroundAudio = validateBackgroundAudio(b.backgroundAudio)
  const content = blocksToPlainText(bodyBlocks).slice(0, 20000)
  const cover = str(b.cover)
  const accent = str(b.accent)

  return {
    title,
    summary,
    content,
    previewSegments,
    bodyBlocks,
    sources,
    displayMode,
    ...(backgroundAudio ? { backgroundAudio } : {}),
    section,
    tags,
    readMinutes,
    ...(cover && isHttpOrStaticPath(cover) ? { cover } : {}),
    sourceInfo: { name: sourceName, url: sourceUrl, copyrightNote },
    ...(typeof b.isFeatured === 'boolean' ? { isFeatured: b.isFeatured } : {}),
    ...(typeof b.isTodayBrief === 'boolean' ? { isTodayBrief: b.isTodayBrief } : {}),
    accent: ACCENTS.includes(accent as (typeof ACCENTS)[number]) ? accent : ACCENTS[0],
  }
}

/** 发布门禁：背景音乐必须具备合法授权与来源记录，否则不得发布 */
export function assertAudioPublishable(audio: BackgroundAudio | undefined): void {
  const err = audioPublishError(audio)
  if (err) throw new AppError(422, 'AUDIO_LICENSE_REQUIRED', err)
}

/** 第五阶段发布门禁（决策 B/C）：展示形式内容完整 + AI 语音就绪且版本一致 */
export function assertPublishable(article: {
  displayMode: DisplayMode
  previewSegments: PreviewSegment[]
  bodyBlocks: BodyBlock[]
  sources: ArticleSourceRef[]
  contentHash: string
  audioReading: { status: string; contentHash: string }
  backgroundAudio?: BackgroundAudio
}): void {
  const failures: string[] = []
  if (article.displayMode === 'dynamic_article' && !article.previewSegments.some((s) => s.type === 'text')) {
    failures.push('动态图文缺少动态预览文字段落')
  }
  if (article.displayMode === 'standard_article' && !article.bodyBlocks.some((b) => b.type === 'paragraph')) {
    failures.push('普通图文缺少正文段落')
  }
  if (!article.bodyBlocks.length) failures.push('正文内容为空')
  if (article.audioReading.status !== 'ready') failures.push(`AI 语音未就绪（当前：${article.audioReading.status}）`)
  else if (article.audioReading.contentHash !== article.contentHash) failures.push('AI 语音版本与正文不一致，须重新生成')
  if (failures.length) {
    throw new AppError(422, 'PUBLISH_GATE_FAILED', `发布门禁未通过：${failures.join('；')}`)
  }
  assertAudioPublishable(article.backgroundAudio)
}

export function parseAction(raw: unknown): TransitionAction {
  const action = str(raw) as TransitionAction
  if (!ACTIONS.includes(action)) {
    throw new AppError(400, 'VALIDATION_ERROR', '不支持的流转动作')
  }
  return action
}

export function parseRejectReason(raw: unknown): string {
  const reason = str(raw)
  if (reason.length < 2 || reason.length > 300) {
    throw new AppError(400, 'REASON_REQUIRED', '退回必须填写 2~300 个字符的原因')
  }
  return reason
}
