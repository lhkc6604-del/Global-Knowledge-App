/**
 * 收藏持久化（本地缓存，明确标注未跨设备同步）。
 * 仅保存文章 ID，知识库按服务端已发布列表过滤展示。
 */
const KEY = 'gka_favorites'

function load() {
  try {
    const v = wx.getStorageSync(KEY)
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function save(ids) {
  try { wx.setStorageSync(KEY, ids) } catch { /* ignore */ }
}

module.exports = {
  ids: load,
  has(id) { return load().includes(id) },
  toggle(id) {
    const ids = load()
    const idx = ids.indexOf(id)
    if (idx >= 0) ids.splice(idx, 1)
    else ids.unshift(id)
    save(ids)
    return idx < 0
  },
}
