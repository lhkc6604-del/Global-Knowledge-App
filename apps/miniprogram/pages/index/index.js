const api = require('../../utils/api.js')
const { SECTIONS, toCards } = require('../../utils/cards.js')

Page({
  data: {
    sections: SECTIONS,
    cards: [],
    featured: null,
    today: [],
    todayLabel: '',
    dataSource: 'mock',
    connected: false,
    loading: true,
  },
  onLoad() {
    const d = new Date()
    const todayLabel = `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
    this.setData({ todayLabel })
    this.load()
  },
  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh())
  },
  async load() {
    this.setData({ loading: true })
    try {
      const [h, a] = await Promise.all([api.health(), api.articles({ pageSize: 50 })])
      const items = (a && a.data && a.data.items) || []
      const cards = toCards(items)
      this.setData({
        connected: !!(h && h.ok),
        dataSource: (h && h.meta && h.meta.source) || 'mock',
        featured: cards.find((c) => c.id === (items.find((x) => x.isFeatured) || {}).id) || cards[0] || null,
        today: cards.filter((c) => items.find((x) => x.id === c.id && x.isTodayBrief)),
        cards,
        loading: false,
      })
    } catch {
      this.setData({ loading: false, connected: false })
    }
  },
  onCardTap(e) {
    wx.navigateTo({ url: `/pages/dynamic/dynamic?id=${e.currentTarget.dataset.id}` })
  },
  onSectionTap(e) {
    wx.navigateTo({ url: `/pages/section/section?key=${e.currentTarget.dataset.key}` })
  },
  goDiscover() {
    wx.switchTab({ url: '/pages/discover/discover' })
  },
})
