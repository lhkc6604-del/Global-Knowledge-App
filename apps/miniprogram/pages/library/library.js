const api = require('../../utils/api.js')
const favorites = require('../../utils/favorites.js')
const { toCards } = require('../../utils/cards.js')

Page({
  data: { cards: [], missingCount: 0, note: '收藏仅保存在本机，未跨设备同步。', loading: false },
  onShow() { this.load() },
  async load() {
    this.setData({ loading: true })
    try {
      const r = await api.articles({ pageSize: 100 })
      const published = (r && r.data && r.data.items) || []
      const ids = favorites.ids()
      const map = new Map(published.map((a) => [a.id, a]))
      const saved = ids.map((id) => map.get(id)).filter(Boolean)
      this.setData({ cards: toCards(saved), missingCount: ids.length - saved.length, loading: false })
    } catch {
      this.setData({ loading: false })
    }
  },
  onCardTap(e) {
    wx.navigateTo({ url: `/pages/dynamic/dynamic?id=${e.currentTarget.dataset.id}` })
  },
  removeFavorite(e) {
    favorites.toggle(e.currentTarget.dataset.id)
    this.load()
  },
})
