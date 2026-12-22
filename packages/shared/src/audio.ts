/**
 * 真实音频资源判定（H5 / 后台 / 服务端共用）。
 * 决策 D 的占位 TTS 使用 example.invalid 永不解析域名；
 * 播放器与质检必须据此如实区分「真实可播放音频」与「占位未就绪」，严禁假阳性。
 */

/** 授权背景音乐（用户提供的真实音频文件，随服务端资源分发） */
export const LICENSED_BGM_MEDIA_ID = 'bgm-licensed-001'
export const LICENSED_BGM_URL = `/api/media/${LICENSED_BGM_MEDIA_ID}/file`

/** 显式占位资源标识：命中任一即判定为「非真实音频」 */
const PLACEHOLDER_PATTERNS = [
  'example.invalid',
  'mock-tts-audio',
  'mock-bg-audio',
  '/mock-',
  'placeholder-',
]

export function isPlaceholderAudioUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true
  const lower = url.trim().toLowerCase()
  return PLACEHOLDER_PATTERNS.some((p) => lower.includes(p))
}

/** 是否为浏览器可直接加载的音频 URL（http/https 或站内相对路径，且非占位） */
export function isPlayableAudioUrl(url: string | undefined | null): boolean {
  if (isPlaceholderAudioUrl(url)) return false
  const u = String(url).trim()
  return /^https?:\/\//i.test(u) || u.startsWith('/')
}

/** 依据真实音频文件头判定是否为合法音频（防止用空文件或文本冒充音频） */
export function detectAudioFormat(data: Uint8Array | Buffer): { mimeType: string; ext: string; label: string } | null {
  const b = data
  if (b.length < 12) return null
  // ID3v2 标签或 MPEG 帧同步
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
    return { mimeType: 'audio/mpeg', ext: 'mp3', label: 'MP3 (ID3v2)' }
  }
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
    return { mimeType: 'audio/mpeg', ext: 'mp3', label: 'MP3 (MPEG frame)' }
  }
  // RIFF....WAVE
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46
    && b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45) {
    return { mimeType: 'audio/wav', ext: 'wav', label: 'WAV' }
  }
  // OggS
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) {
    return { mimeType: 'audio/ogg', ext: 'ogg', label: 'OGG' }
  }
  // ftyp (M4A / MP4 容器)
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    return { mimeType: 'audio/mp4', ext: 'm4a', label: 'M4A/MP4' }
  }
  // fLaC
  if (b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43) {
    return { mimeType: 'audio/flac', ext: 'flac', label: 'FLAC' }
  }
  return null
}
