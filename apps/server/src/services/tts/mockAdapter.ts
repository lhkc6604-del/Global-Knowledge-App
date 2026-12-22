/**
 * 占位 TTS 适配实现（决策 D）：不调用任何外部服务、不产生真实语音文件。
 * 仅生成与正文块绑定的分段定位/时间轴，音频 URL 显式标注为占位，
 * 供 H5 悬浮播放器与段落高亮全链路验收；上线须替换为已授权的真实 TTS。
 */
import type { BodyBlock } from '@gka/shared'
import type { GeneratedVoice, TtsAdapter } from './adapter.js'
import { extractReadableText } from './adapter.js'

export const mockTtsAdapter: TtsAdapter = {
  name: 'mock-placeholder-tts',
  isPlaceholder: true,
  async synthesize(blocks: BodyBlock[]): Promise<GeneratedVoice> {
    const readable = extractReadableText(blocks)
    let cursor = 0
    const segments = readable.map((r) => {
      const startMs = cursor
      cursor += Math.max(1200, r.text.length * 180)
      return { blockIndex: r.blockIndex, text: r.text, startMs, endMs: cursor }
    })
    return {
      audioUrl: 'https://example.invalid/mock-tts-audio.mp3',
      segments,
      durationMs: cursor,
    }
  },
}
