/**
 * SPEC C：完整文章阅读页
 * - 正文结构化块顺序渲染，可自由上下滑动，不自动滚动、不自动播放音乐
 * - 无相关推荐/作者/关注/点赞/评论
 * - 底部仅「收藏」「分享」
 */
const api = require('../../utils/api.js')
const favorites = require('../../utils/favorites.js')
const { sectionTitle } = require('../../utils/cards.js')

Page({
  data: {
    article: null,
    blocks: [],
    sources: [],
    saved: false,
    loading: true,
    err: '',
    note: '',
    shareTitle: '',
    coverFailed: false,
  },
  onLoad(options) {
    this.articleId = options.id
    this.load()
  },
  async load() {
    this.setData({ loading: true, err: '', coverFailed: false })
    try {
      const r = await api.article(this.articleId)
      const a = r.data
      const blocks = (a.bodyBlocks || []).map((b) => ({ ...b, failed: false }))
      this.setData({
        article: { ...a, sectionLabel: sectionTitle(a.section), date: (a.publishedAt || a.updatedAt || '').slice(0, 10) },
        blocks,
        sources: a.sources || [],
        saved: favorites.has(this.articleId),
        shareTitle: a.title,
        loading: false,
      })
    } catch (e) {
      this.setData({ loading: false, err: `文章不存在或未发布：${e.message || e}` })
    }
  },
  toggleFavorite() {
    const added = favorites.toggle(this.articleId)
    this.setData({ saved: added, note: added ? '已加入知识库（仅本机保存，未跨设备同步）' : '已取消收藏' })
  },
  onShareAppMessage() {
    return {
      title: this.data.shareTitle || 'Global Knowledge',
      path: `/pages/dynamic/dynamic?id=${this.articleId}`,
    }
  },
  onCoverError() {
    this.setData({ coverFailed: true })
  },
  onBlockImageError(e) {
    const idx = e.currentTarget.dataset.index
    const key = `blocks[${idx}].failed`
    this.setData({ [key]: true })
  },
  goBackHome() {
    wx.switchTab({ url: '/pages/index/index' })
  },
})
