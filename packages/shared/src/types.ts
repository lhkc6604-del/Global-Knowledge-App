/**
 * 全端共享数据模型（H5 / 管理后台 / 小程序 / 服务端唯一事实来源）
 * 说明：板块与导航命名沿用产品基线 V2.0；内容条目为【模拟数据】，非真实资讯。
 */

/** 四大内容板块（不含个人知识管理板块） */
export type SectionKey = 'world' | 'worth' | 'behind' | 'angle'

/** 底部四个导航入口 */
export type NavKey = 'home' | 'discover' | 'library' | 'mine'

export interface SectionMeta {
  key: SectionKey
  title: string
  subtitle: string
  order: number
}

export interface Article {
  id: string
  title: string
  summary: string
  section: SectionKey
  tags: string[]
  readMinutes: number
  source: string
  publishedAt: string
  isFeatured?: boolean
  isTodayBrief?: boolean
  /** 视觉占位色，仅用于骨架阶段区分卡片，不代表最终视觉规范 */
  accent: string
}

export type UserRole = 'viewer' | 'editor' | 'admin'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  role: UserRole
}

export interface ApiResponse<T> {
  ok: boolean
  data: T
  /** 明确标注数据来源，禁止把模拟数据伪装成真实数据 */
  meta: {
    source: 'mock' | 'real'
    timestamp: string
    message?: string
  }
}

export interface HealthData {
  status: 'ok'
  service: string
  version: string
  dataSource: 'mock' | 'real'
  uptimeSeconds: number
}
