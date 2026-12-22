const api = require('../../utils/api.js')
const { SECTIONS, toCards } = require('../../utils/cards.js')

Page({
  data: { key: '', meta: null, cards: [], loading: false },
  onLoad(options) {
    const key = options.key || 'world'
    const meta = SECTIONS.find((s) => s.key === key) || SECTIONS[0]
    this.setData({ key, meta }, () => this.load())
  },
  async load() {
    this.setData({ loading: true })
    try {
      const r = await api.articles({ section: this.data.key, pageSize: 50 })
      this.setData({ cards: toCards((r && r.data && r.data.items) || []), loading: false })
    } catch {
      this.setData({ loading: false })
    }
  },
  onCardTap(e) {
    wx.navigateTo({ url: `/pages/dynamic/dynamic?id=${e.currentTarget.dataset.id}` })
  },
})
