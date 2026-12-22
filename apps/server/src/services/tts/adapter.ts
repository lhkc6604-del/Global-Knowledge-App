/**
 * 第五阶段：TTS 可替换适配层（决策 D）。
 * 默认使用零成本占位实现，跑通全链路与验收；接入真实云 TTS 时只需替换本实现。
 * 严禁把占位音频当成真实语音或伪造外部服务状态。
 */
import type { BodyBlock } from '@gka/shared'
// 真实云 TTS 适配器由 store 按配置注入，本模块仅定义契约与共享工具

export interface GeneratedVoice {
  /** 音频资源 URL（占位实现返回显式标注的占位地址；真实实现落盘后由调用方填充站内地址） */
  audioUrl: string
  /** 分段音频与正文块下标、时间轴绑定 */
  segments: Array<{ blockIndex: number; text: string; audioUrl?: string; startMs: number; endMs: number }>
  durationMs: number
  /** 真实云 TTS 返回的音频字节（仅真实适配器提供） */
  audioBytes?: Buffer
  mimeType?: string
  provider?: string
}

export interface TtsAdapter {
  readonly name: string
  readonly isPlaceholder: boolean
  synthesize(blocks: BodyBlock[], options?: { rate?: number }): Promise<GeneratedVoice>
}

export function extractReadableText(blocks: BodyBlock[]): Array<{ blockIndex: number; text: string }> {
  const out: Array<{ blockIndex: number; text: string }> = []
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
        // 信息图表朗读文字替代描述，避免只读标题丢失关键信息
        text = b.altText
        break
      case 'image':
        text = [b.alt, b.caption].filter(Boolean).join(' ')
        break
    }
    if (text.trim()) out.push({ blockIndex, text: text.trim() })
  })
  return out
}
