const api = require('../../utils/api.js')
const { SECTIONS, toCards } = require('../../utils/cards.js')

Page({
  data: { sections: SECTIONS, filter: 'all', cards: [], total: 0, loading: false },
  onLoad() { this.load() },
  setFilter(e) {
    this.setData({ filter: e.currentTarget.dataset.key }, () => this.load())
  },
  async load() {
    this.setData({ loading: true })
    try {
      const r = await api.articles({
        ...(this.data.filter === 'all' ? {} : { section: this.data.filter }),
        pageSize: 50,
        sort: 'newest',
      })
      const items = (r && r.data && r.data.items) || []
      this.setData({ cards: toCards(items), total: (r && r.data && r.data.total) || 0, loading: false })
    } catch {
      this.setData({ loading: false })
    }
  },
  onCardTap(e) {
    wx.navigateTo({ url: `/pages/dynamic/dynamic?id=${e.currentTarget.dataset.id}` })
  },
})
