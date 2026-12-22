/**
 * 收藏持久化（开发阶段）：使用 localStorage 保存在本机浏览器。
 * 明确标注：尚未跨设备同步，接入用户体系后迁移到服务端；收集的是文章 ID，
 * 展示时再按服务端「已发布」列表过滤，避免展示被撤回/退回的内容。
 */
import { ref } from 'vue'

const KEY = 'gka_h5_favorites'
export const FAVORITES_NOTE = '仅保存在本机浏览器，尚未跨设备同步（账号体系待产品拍板）'

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function write(ids: string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* ignore */ }
}

const ids = ref<string[]>(read())

export function useFavorites() {
  const has = (id: string) => ids.value.includes(id)
  const toggle = (id: string) => {
    ids.value = has(id) ? ids.value.filter((x) => x !== id) : [...ids.value, id]
    write(ids.value)
    return has(id)
  }
  return { ids, has, toggle, note: FAVORITES_NOTE }
}

/** 供知识库页刷新读取（多标签页场景） */
export function reloadFavorites(): string[] {
  ids.value = read()
  return ids.value
}
