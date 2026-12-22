/**
 * H5 用户行为上报（收藏 / 取消收藏 / 分享 / 阅读）
 * 与后台共用同一服务端与数据库，匿名访客标识保存在本机浏览器；
 * 上报失败不影响用户阅读体验，仅静默降级。
 */
import type { UserEventType } from '@gka/shared'

const VISITOR_KEY = 'gka_h5_visitor'

function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return 'v-anonymous'
  }
}

export function reportEvent(type: UserEventType, articleId: string, meta?: { channel?: string; note?: string }): void {
  const base = import.meta.env.VITE_API_BASE || '/api'
  const payload = JSON.stringify({ visitorId: visitorId(), type, articleId, ...(meta ? { meta } : {}) })
  // 使用 sendBeacon 优先，页面关闭时也能送达；降级为 fetch
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon(`${base}/events`, blob)) return
    }
    fetch(`${base}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => { /* 行为上报失败不影响阅读 */ })
  } catch { /* ignore */ }
}
