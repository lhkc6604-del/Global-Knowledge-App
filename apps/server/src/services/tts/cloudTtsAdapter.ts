/**
 * 真实云 TTS 适配器（OpenAI 兼容 /v1/audio/speech 协议，如 Azure OpenAI TTS、SiliconFlow 等官方授权服务）。
 * 严格边界：
 *   - 仅使用服务商官方发布的音色与参数，严禁克隆真人声音、严禁上传参考音频做声音复刻。
 *   - 密钥从环境变量 TTS_API_KEY 读取，绝不硬编码。
 *   - 只有同时配置 TTS_BASE_URL / TTS_API_KEY / TTS_MODEL / TTS_VOICE 才启用，
 *     否则 isPlaceholder=true，不伪造任何外部调用或音频文件。
 */
import { detectAudioFormat, type BodyBlock } from '@gka/shared'
import type { GeneratedVoice, TtsAdapter } from './adapter.js'
import { extractReadableText } from './adapter.js'

export interface CloudTtsConfig {
  provider: string
  baseUrl: string
  apiKey: string
  model: string
  voice: string
  rate?: number
}

export function createCloudTtsAdapter(cfg: CloudTtsConfig): TtsAdapter {
  const enabled = Boolean(cfg.baseUrl && cfg.apiKey && cfg.model && cfg.voice)
  return {
    name: enabled ? `cloud-tts:${cfg.provider || cfg.baseUrl}` : 'cloud-tts:not-configured',
    isPlaceholder: !enabled,
    async synthesize(blocks: BodyBlock[], options?: { rate?: number }): Promise<GeneratedVoice> {
      if (!enabled) throw new Error('真实云 TTS 未配置：需 TTS_BASE_URL / TTS_API_KEY / TTS_MODEL / TTS_VOICE')
      const readable = extractReadableText(blocks)
      if (!readable.length) throw new Error('无可读正文，无法合成语音')
      const fullText = readable.map((r) => r.text).join('\n')
      const res = await fetch(`${cfg.baseUrl}/v1/audio/speech`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: cfg.model,
          voice: cfg.voice,
          input: fullText,
          speed: options?.rate ?? cfg.rate ?? 1,
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(120_000),
      })
      if (!res.ok) {
        const detail = await res.text().catch(() => '')
        throw new Error(`云 TTS 合成失败（HTTP ${res.status}）：${detail.slice(0, 300)}`)
      }
      const bytes = Buffer.from(await res.arrayBuffer())
      if (!bytes.length || !detectAudioFormat(bytes)) {
        throw new Error('云 TTS 返回内容不是合法音频文件，拒绝作为真实语音入库')
      }
      // 分段定位：由正文字符比例估算时间轴，供 H5 正文同步高亮；音频为整篇真实输出。
      const totalChars = readable.reduce((n, r) => n + r.text.length, 0)
      const estDurationMs = Math.max(1200, Math.round(bytes.length / 2000 * 1000))
      let cursor = 0
      const segments = readable.map((r) => {
        const startMs = cursor
        cursor += Math.max(1200, Math.round(estDurationMs * (r.text.length / totalChars)))
        return { blockIndex: r.blockIndex, text: r.text, startMs, endMs: cursor }
      })
      return {
        audioUrl: '', // 由调用方落盘为媒体资产后填充真实 /api/media/:id/file
        segments,
        durationMs: cursor,
        audioBytes: bytes,
        mimeType: 'audio/mpeg',
        provider: cfg.provider || cfg.baseUrl,
      }
    },
  }
}
