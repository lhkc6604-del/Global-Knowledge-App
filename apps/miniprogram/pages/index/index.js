const api = require('../../utils/api.js')

const MOCK_SECTIONS = [
  { key: 'world', title: '看看世界', subtitle: '海外信息 · 全球视野' },
  { key: 'worth', title: '值得关注', subtitle: '高价值筛选 · 事实核验' },
  { key: 'behind', title: '看懂背后', subtitle: '商业 · 经济 · 科技逻辑' },
  { key: 'angle', title: '换个角度', subtitle: '思维拓展 · 认知提升' },
]

Page({
  data: { sections: MOCK_SECTIONS, dataSource: 'mock', connected: false },
  onLoad() {
    api.health()
      .then((res) => this.setData({ connected: !!(res && res.ok), dataSource: res?.meta?.source || 'mock' }))
      .catch(() => {})
  },
})
