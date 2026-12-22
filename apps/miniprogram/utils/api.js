/**
 * 小程序 API 对接层，路径与 packages/shared/src/contracts.ts 保持一致。
 * 当前为骨架：真机需在微信公众平台配置 request 合法域名，并替换 apiBase。
 */
const app = getApp()

function request(path) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBase}${path}`,
      method: 'GET',
      success: (res) => resolve(res.data),
      fail: reject,
    })
  })
}

module.exports = {
  health: () => request('/api/health'),
  sections: () => request('/api/sections'),
  articles: () => request('/api/articles'),
}
