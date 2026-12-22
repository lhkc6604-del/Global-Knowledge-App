/**
 * 真实 DeepSeek 文本分析服务：用于「AI 分析文章并推荐三个候选声音」。
 * 严格边界：DeepSeek 仅提供文本/多模态对话能力，不提供 TTS 语音合成；
 * 本服务只输出「文本层面的声音风格建议」，绝不伪造语音文件或合成状态。
 * 密钥从环境变量 DEEPSEEK_API_KEY 读取，禁止硬编码进代码库。
 */
import type { BodyBlock } from '@gka/shared'

export interface VoiceCandidate {
  /** 候选序号 1~3 */
  rank: number
  /** 建议的声音风格名称（如：沉稳叙述 / 温和解读 / 轻快讲述） */
  style: string
  /** 建议语速 0.8~1.3 */
  suggestedRate: number
  /** 建议停顿与语气说明 */
  pacing: string
  /** 为什么适合这篇文章（基于文本特征的分析） */
  reason: string
  /** 适配的官方音色类型标签（仅通用风格分类，不含具体克隆音色） */
  timbreTag: 'warm-female' | 'calm-male' | 'neutral' | 'bright-female' | 'steady-male'
}

export interface VoiceRecommendation {
  provider: 'deepseek'
  model: string
  /** 明确标注：文本推荐，非语音合成 */
  kind: 'text-analysis-only'
  candidates: VoiceCandidate[]
  /** 生成依据摘要 */
  basis: string
  generatedAt: string
}

function collectText(blocks: BodyBlock[]): string {
  return blocks.map((b) => {
    switch (b.type) {
      case 'paragraph': case 'heading': case 'highlight': case 'quote': case 'source': return b.text
      case 'data': return [b.title, ...b.items.map((x) => `${x.label}${x.value}`), b.note].filter(Boolean).join(' ')
      case 'chart': return b.altText
      case 'image': return [b.alt, b.caption].filter(Boolean).join(' ')
    }
  }).filter(Boolean).join(' ').slice(0, 4000)
}

export async function recommendVoices(input: {
  apiKey: string
  baseUrl: string
  model: string
  title: string
  summary: string
  bodyBlocks: BodyBlock[]
}): Promise<VoiceRecommendation> {
  if (!input.apiKey) {
    throw new Error('DEEPSEEK_API_KEY 未配置：无法执行真实文章分析')
  }
  const text = collectText(input.bodyBlocks)
  const prompt = [
    '你是播客声音导演。请基于下面这篇文章的题材、情绪、信息密度与受众（年轻用户、年轻女性为主），推荐 3 个不同的「官方授权音色风格」候选。',
    '要求：仅使用通用音色风格分类，严禁克隆任何真人声音，严禁指定具体真人姓名。',
    '只返回严格 JSON，结构：{"basis":"一句话分析依据","candidates":[{"rank":1,"style":"风格名","suggestedRate":1.0,"pacing":"停顿与语气建议","reason":"推荐理由","timbreTag":"warm-female"}, ...]}',
    'timbreTag 仅可为 warm-female / calm-male / neutral / bright-female / steady-male 之一；三个候选风格需明显区分；suggestedRate 在 0.8~1.3 之间。',
    `标题：${input.title}`,
    `导读：${input.summary}`,
    `正文节选：${text}`,
  ].join('\n')

  const res = await fetch(`${input.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: input.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      max_tokens: 1500,
    }),
    signal: AbortSignal.timeout(45_000),
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`DeepSeek 请求失败（HTTP ${res.status}）：${detail.slice(0, 300)}`)
  }
  const payload = await res.json() as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = payload.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('DeepSeek 未返回分析内容')
  let parsed: { basis?: string; candidates?: Array<Partial<VoiceCandidate>> }
  try {
    parsed = JSON.parse(content) as typeof parsed
  } catch {
    throw new Error('DeepSeek 返回内容不是合法 JSON，无法解析候选声音')
  }
  const allowedTags = ['warm-female', 'calm-male', 'neutral', 'bright-female', 'steady-male']
  const candidates: VoiceCandidate[] = (parsed.candidates || []).slice(0, 3).map((c, i) => ({
    rank: i + 1,
    style: String(c.style || `候选 ${i + 1}`).slice(0, 40),
    suggestedRate: typeof c.suggestedRate === 'number' && c.suggestedRate >= 0.8 && c.suggestedRate <= 1.3
      ? c.suggestedRate : 1,
    pacing: String(c.pacing || '自然停顿').slice(0, 160),
    reason: String(c.reason || '').slice(0, 220),
    timbreTag: allowedTags.includes(String(c.timbreTag)) ? c.timbreTag as VoiceCandidate['timbreTag'] : 'neutral',
  }))
  if (candidates.length < 3) throw new Error('DeepSeek 返回的候选声音不足 3 个')
  return {
    provider: 'deepseek',
    model: input.model,
    kind: 'text-analysis-only',
    candidates,
    basis: String(parsed.basis || '基于文章题材与信息密度的文本分析').slice(0, 200),
    generatedAt: new Date().toISOString(),
  }
}
