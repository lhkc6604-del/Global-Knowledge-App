/**
 * 服务端输入校验与统一错误定义（Issue #4）。
 * 所有管理端写操作均经此校验，防止非法字段、越权状态流转与空白必填项。
 */
import type { ArticleInput, SectionKey } from '@gka/shared'

/** 流转动作（不含 create/update，它们是直接写操作） */
export type TransitionAction = 'submit' | 'approve' | 'reject' | 'withdraw'

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'REASON_REQUIRED'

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

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

export function validateArticleInput(raw: unknown): ArticleInput {
  if (!raw || typeof raw !== 'object') {
    throw new AppError(400, 'VALIDATION_ERROR', '请求体必须是 JSON 对象')
  }
  const b = raw as Record<string, unknown>
  const title = str(b.title)
  const summary = str(b.summary)
  const content = str(b.content)
  const author = str(b.author)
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
    throw new AppError(400, 'VALIDATION_ERROR', '摘要需为 2~400 个字符')
  }
  if (content.length < 2 || content.length > 20000) {
    throw new AppError(400, 'VALIDATION_ERROR', '正文需为 2~20000 个字符')
  }
  if (!SECTION_KEYS.includes(section)) {
    throw new AppError(400, 'VALIDATION_ERROR', '所属板块不合法')
  }
  if (!Number.isInteger(readMinutes) || readMinutes < 1 || readMinutes > 120) {
    throw new AppError(400, 'VALIDATION_ERROR', '阅读时长需为 1~120 的整数（分钟）')
  }
  if (author.length < 1 || author.length > 80) {
    throw new AppError(400, 'VALIDATION_ERROR', '作者/来源说明需为 1~80 个字符')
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

  const cover = str(b.cover)
  const accent = str(b.accent)

  return {
    title,
    summary,
    content,
    section,
    tags,
    readMinutes,
    ...(cover ? { cover } : {}),
    author,
    sourceInfo: { name: sourceName, url: sourceUrl, copyrightNote },
    ...(typeof b.isFeatured === 'boolean' ? { isFeatured: b.isFeatured } : {}),
    ...(typeof b.isTodayBrief === 'boolean' ? { isTodayBrief: b.isTodayBrief } : {}),
    accent: ACCENTS.includes(accent as (typeof ACCENTS)[number]) ? accent : ACCENTS[0],
  }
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
