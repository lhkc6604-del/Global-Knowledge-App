/**
 * 小程序 API 对接层，路径与 packages/shared/src/contracts.ts 保持一致。
 * 按 SPEC：仅读取已发布内容；无相关推荐接口；无社交/点赞接口。
 * 真机需在微信公众平台配置 request 合法域名，并替换 apiBase。
 */
const app = getApp()

function request(path) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBase}${path}`,
      method: 'GET',
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data)
        else reject(new Error(`HTTP ${res.statusCode}`))
      },
      fail: reject,
    })
  })
}

function query(params = {}) {
  const p = []
  for (const k of Object.keys(params)) {
    if (params[k] !== undefined && params[k] !== null && params[k] !== '') p.push(`${k}=${encodeURIComponent(params[k])}`)
  }
  const s = p.join('&')
  return s ? `?${s}` : ''
}

module.exports = {
  health: () => request('/api/health'),
  sections: () => request('/api/sections'),
  articles: (params = {}) => request(`/api/articles${query(params)}`),
  article: (id) => request(`/api/articles/${encodeURIComponent(id)}`),
}
