/** 将服务端已发布文章转换为固定卡片视图模型（SPEC A） */
const SECTIONS = [
  { key: 'world', title: '看看世界', subtitle: '海外信息 · 全球视野' },
  { key: 'worth', title: '值得关注', subtitle: '高价值筛选 · 事实核验' },
  { key: 'behind', title: '看懂背后', subtitle: '商业 · 经济 · 科技逻辑' },
  { key: 'angle', title: '换个角度', subtitle: '思维拓展 · 认知提升' },
]

function sectionTitle(key) {
  const s = SECTIONS.find((x) => x.key === key)
  return s ? s.title : ''
}

function toCards(items = []) {
  return items.map((a, i) => {
    const firstPara = (a.bodyBlocks || []).find((b) => b.type === 'paragraph')
    const text = a.summary || (firstPara ? firstPara.text : '')
    const excerpt = text.length > 78 ? `${text.slice(0, 78)}…` : text
    return {
      id: a.id,
      title: a.title,
      excerpt,
      section: a.section,
      sectionTitle: sectionTitle(a.section),
      readMinutes: a.readMinutes,
      cover: a.cover || '',
      accent: a.accent || '#8c3b2b',
      num: String(i + 1).padStart(2, '0'),
    }
  })
}

module.exports = { SECTIONS, sectionTitle, toCards }
