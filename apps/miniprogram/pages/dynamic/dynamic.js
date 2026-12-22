/**
 * SPEC B：单篇内容动态展示页（点击固定卡片后进入）
 * - previewSegments 分段依次呈现，平滑上移，节奏可读，结束停留不循环
 * - 暂停/继续、用户手动接管滚动、明确「阅读全文」入口
 * - 可选背景音乐：不假设允许有声自动播放；首次用户点击后启动；离页/切后台停止；禁止叠加；加载失败不影响文字
 * - 尊重减少动态效果偏好；不含任何社交元素或推荐流
 */
const api = require('../../utils/api.js')
const { sectionTitle } = require('../../utils/cards.js')

Page({
  data: {
    article: null,
    segments: [],
    activeIndex: 0,
    paused: false,
    finished: false,
    reducedMotion: false,
    hasAudio: false,
    musicOn: false,
    musicBlocked: false,
    musicError: '',
    coverFailed: false,
    loading: true,
    err: '',
  },
  timer: null,
  audioCtx: null,

  onLoad(options) {
    this.articleId = options.id
    try {
      const info = wx.getSystemInfoSync()
      this.setData({ reducedMotion: !!(info && info.reduceMotion) })
    } catch { /* ignore */ }
    this.load()
  },

  async load() {
    this.stopAll()
    this.setData({ loading: true, err: '', activeIndex: 0, paused: false, finished: false, musicBlocked: false, musicError: '', coverFailed: false })
    try {
      const r = await api.article(this.articleId)
      const a = r.data
      const segs = (a.previewSegments || []).map((s) => ({
        ...s,
        visible: false,
        failed: false,
      }))
      this.setData({
        article: { ...a, sectionLabel: sectionTitle(a.section) },
        segments: segs,
        hasAudio: !!(a.backgroundAudio && a.backgroundAudio.url),
        loading: false,
      })
      this.updateVisible(0)
      if (this.data.reducedMotion || segs.length <= 1) {
        this.setData({ finished: true })
      } else {
        this.startTimer()
      }
    } catch (e) {
      this.setData({ loading: false, err: `内容不存在或未发布：${e.message || e}` })
    }
  },

  updateVisible(idx) {
    const segments = this.data.segments.map((s, i) => ({ ...s, visible: i <= idx || this.data.reducedMotion }))
    this.setData({ segments, activeIndex: idx })
  },

  startTimer() {
    this.stopTimer()
    if (this.data.paused || this.data.finished || this.data.reducedMotion || this.data.segments.length <= 1) return
    this.timer = setInterval(() => {
      const next = this.data.activeIndex + 1
      if (next < this.data.segments.length) {
        this.updateVisible(next)
      } else {
        this.setData({ finished: true })
        this.stopTimer()
      }
    }, 3600)
  },

  stopTimer() {
    if (this.timer) { clearInterval(this.timer); this.timer = null }
  },

  togglePause() {
    if (this.data.finished) {
      this.updateVisible(0)
      this.setData({ paused: false, finished: false })
      this.startTimer()
      if (this.data.musicOn) this.playAudio()
      return
    }
    const paused = !this.data.paused
    this.setData({ paused })
    if (paused) { this.stopTimer(); this.pauseAudio() }
    else { this.startTimer(); if (this.data.musicOn) this.playAudio() }
  },

  onUserScroll() {
    // 用户手动滚动即接管阅读，暂停自动推进
    if (!this.data.paused && !this.data.finished && !this.data.reducedMotion) {
      this.setData({ paused: true })
      this.stopTimer()
      this.pauseAudio()
    }
  },

  /* -------- 音乐生命周期（单实例，禁止叠加） -------- */
  ensureAudioCtx() {
    if (this.audioCtx) return this.audioCtx
    const url = this.data.article && this.data.article.backgroundAudio && this.data.article.backgroundAudio.url
    if (!url) return null
    const ctx = wx.createInnerAudioContext()
    ctx.src = url
    ctx.loop = true
    ctx.obeyMuteSwitch = true
    ctx.onError(() => {
      this.setData({ musicError: '背景音乐加载失败或格式不支持，文字展示不受影响。', musicOn: false })
      this.pauseAudio()
    })
    this.audioCtx = ctx
    return ctx
  },

  playAudio() {
    const ctx = this.ensureAudioCtx()
    if (!ctx) return
    try {
      ctx.play()
      this.setData({ musicOn: true, musicBlocked: false, musicError: '' })
    } catch {
      this.setData({ musicOn: false, musicBlocked: true })
    }
  },

  pauseAudio() {
    if (this.audioCtx) {
      try { this.audioCtx.pause() } catch { /* ignore */ }
    }
  },

  stopAudio() {
    if (this.audioCtx) {
      try { this.audioCtx.stop(); this.audioCtx.destroy() } catch { /* ignore */ }
      this.audioCtx = null
    }
  },

  toggleMusic() {
    if (this.data.musicOn) {
      this.pauseAudio()
      this.setData({ musicOn: false })
    } else {
      this.playAudio()
    }
  },

  onFirstInteraction() {
    if (this.data.musicBlocked && this.data.hasAudio && !this.data.musicOn && !this.data.paused) {
      this.playAudio()
    }
  },

  stopAll() {
    this.stopTimer()
    this.stopAudio()
    this.setData({ musicOn: false })
  },

  goReadFull() {
    this.stopAll()
    wx.navigateTo({ url: `/pages/article/article?id=${this.articleId}` })
  },

  onCoverError() {
    this.setData({ coverFailed: true })
  },
  onSegImageError(e) {
    const idx = e.currentTarget.dataset.index
    this.setData({ [`segments[${idx}].failed`]: true })
  },

  onHide() { this.stopAll() },
  onUnload() { this.stopAll() },
})
