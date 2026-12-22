/**
 * 服务端真实音频资源加载。
 * 授权背景音乐文件随项目分发于 apps/server/assets/，开发(src)与构建(dist)均位于其上一级目录下。
 * 严禁伪造音频：文件缺失时如实抛错，不以空 Buffer 或占位 URL 冒充。
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LICENSED_BGM_MEDIA_ID, detectAudioFormat, type MediaAsset } from '@gka/shared'

const HERE = dirname(fileURLToPath(import.meta.url))
const CANDIDATES = [
  resolve(HERE, '../../../assets/bgm-licensed-001.mp3'),
  resolve(process.cwd(), 'apps/server/assets/bgm-licensed-001.mp3'),
  resolve(process.cwd(), 'assets/bgm-licensed-001.mp3'),
]

export const LICENSED_BGM_FILENAME = 'bgm-licensed-001.mp3'

export function licensedBgmPath(): string {
  const found = CANDIDATES.find((p) => existsSync(p))
  if (!found) {
    throw new Error(`授权背景音乐文件缺失：${CANDIDATES.join(' / ')}`)
  }
  return found
}

export function loadLicensedBgm(): Buffer {
  const path = licensedBgmPath()
  const data = readFileSync(path)
  if (!detectAudioFormat(data)) {
    throw new Error(`授权背景音乐文件不是合法音频格式：${path}`)
  }
  return data
}

export function buildLicensedBgmSeed(): { asset: Omit<MediaAsset, 'url'>; data: Buffer } {
  const data = loadLicensedBgm()
  const asset: Omit<MediaAsset, 'url'> = {
    id: LICENSED_BGM_MEDIA_ID,
    articleId: 'global',
    kind: 'audio',
    filename: LICENSED_BGM_FILENAME,
    mimeType: 'audio/mpeg',
    sizeBytes: statSync(licensedBgmPath()).size,
    alt: '授权背景音乐',
    caption: '授权背景音乐（产品负责人提供的 audio.mp3，约 31 秒）',
    sourceNote: '产品负责人提供授权音频文件 audio.mp3；具体授权范围以负责人确认为准',
    createdAt: '2026-12-22T20:38:00.000Z',
    createdBy: 'system',
  }
  return { asset, data }
}
