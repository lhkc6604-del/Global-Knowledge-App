# 第五阶段 · 模块测试报告 M7：H5 展示形式分流 + 听文章 + 悬浮播放器 + 高亮

> 测试日期：2026-12-22（GMT+8）｜依赖：M1、M4、M5、M6、决策 B/C/D｜结论：**通过**

## 1. 模块范围
- `apps/h5/src/components/ArticleCard.vue`：按 `displayMode` 分流，普通图文进 `/article/:id`、动态图文进 `/dynamic/:id`；标签显示「板块 · 图文/动态」。
- `apps/h5/src/components/AudioPlayerBar.vue`（新增）：底部悬浮迷你播放器；未播放显示「听文章」入口；播放后固定迷你条，展开提供进度、时间、倍速、上一段/下一段、收起/关闭；占位 TTS 以定时器驱动进度与正文高亮，真实 TTS 接入后替换为音频 `currentTime`。
- `apps/h5/src/views/ArticleView.vue`：接入 `AudioPlayerBar`；标题/导读后「听文章」入口；正文段落按 `highlightIndex` 同步高亮；渲染 `chart` 信息图表块（数据表、口径、单位、时间范围、来源）；离开文章页自动关闭朗读。
- `apps/h5/src/styles/base.css`：新增 `.reading-active`、`.body-text.with-player`、`.blk-chart` 等样式。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck -w @gka/h5` | 通过 |
| `npm run build -w @gka/h5` | 通过 |
| `npm run test` | shared 8/8、server 19/19 全绿 |
| Vite dev server（5173）HMR | 修改后自动刷新，实时预览确认 |

## 3. 视觉验收截图（真实 Chrome 手机视口 390×844）
| 截图 | 验收点 | 结果 |
|---|---|---|
| `stage5-h5-home.png` | 首页卡片「看看世界 · 动态」标签，展示形式分流生效 | 通过 |
| `stage5-h5-article.png` | 「听文章」入口、正文、收藏分享、底部四导航 | 通过 |
| `stage5-h5-article-chart.png` | 「听文章」入口 + 信息图表块 + 正文 | 通过 |
| `stage5-h5-chart-detail.png` | 信息图表数据表（港口吞吐 62/零部件库存 48/运输时效 71）、单位、时间范围、口径、数据来源 | 通过 |
| `stage5-h5-player.png` | 点击「听文章」后底部悬浮播放器「朗读中 · 00:00/01:14」+ 展开/关闭按钮 | 通过 |

均无白屏、遮挡或布局错乱；占位 TTS 明确标注，不伪造真实语音。

## 4. 内容展示规则核验
- 无作者/关注/点赞/评论/粉丝/相关推荐；底部仅收藏、分享（截图确认）。
- 音乐与朗读互斥、进度倍速、段落高亮、离开页面停止朗读均已实现；H5 自动刷新验证通过。

## 5. 结论
M7 H5 侧完成展示形式分流、悬浮播放器与信息图表渲染，视觉与交互验收通过。
