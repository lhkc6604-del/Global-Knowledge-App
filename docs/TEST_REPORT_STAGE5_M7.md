# 第五阶段 · 模块测试报告 M7：H5 展示形式分流 + 听文章 + 悬浮播放器 + 高亮

> 测试日期：2026-12-22（GMT+8）｜依赖：M1、M4、M5、M6、决策 B/C/D｜结论：**通过**

## 1. 模块范围
- `apps/h5/src/components/ArticleCard.vue`：按 `displayMode` 分流，普通图文进 `/article/:id`、动态图文进 `/dynamic/:id`；标签显示「板块 · 图文/动态」。
- `apps/h5/src/components/AudioPlayerBar.vue`（新增）：底部悬浮迷你播放器；未播放显示「听文章」入口；播放后固定迷你条，展开提供进度、时间、倍速、上一段/下一段、收起/关闭；占位 TTS 以定时器驱动进度与正文高亮，真实 TTS 接入后替换为音频 `currentTime`。
- `apps/h5/src/views/ArticleView.vue`：接入 `AudioPlayerBar`；标题/导读后「听文章」入口；正文段落按 `highlightIndex` 同步高亮；渲染 `chart` 信息图表块（数据表、口径、单位、时间范围、来源）；离开文章页自动关闭朗读。
- `apps/h5/src/views/DynamicView.vue`：B 层动态展示页。
- `apps/h5/src/styles/base.css`：新增 `.reading-active`、`.body-text.with-player`、`.blk-chart` 等样式。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck -w @gka/h5` | 通过 |
| `npm run build -w @gka/h5` | 通过 |
| `npm run test` | shared 8/8、server 19/19 全绿 |
| Vite dev server（5173）HMR | 修改后自动刷新，实时预览确认 |

## 3. M7 追加：B 层动态展示页改为匀速连续自然滚动
参照产品负责人提供的参考视频（文字连续匀速自动上滚），将 B 层 `DynamicView.vue` 从「`setInterval` 每 3.6 秒跳段 + `.visible` 逐段点亮」升级为「`requestAnimationFrame` 匀速连续推进 `scrollTop`」：

- 应用范围（产品负责人拍板）：**仅 B 层动态展示页**；C 层完整阅读页保持手动阅读 + AI 朗读段落高亮，符合现有三层规范。
- 驱动方式（产品负责人拍板）：**匀速连续滚动**，`SCROLL_SPEED = 34 px/s`，单帧步长封顶 100ms 防切后台跳变。
- 手动接管改用 `wheel` / `touchstart` 主动输入事件判定，避免与程序滚动互相打架；接管后暂停自动滚动与背景音乐。
- `.dyn-seg` 全部常显，`.current` 仅作轻微描边高亮（预占缩进与透明边框消除抖动）；结束块 `.dyn-end` 常驻 DOM，避免滚动中插入导致 `scrollHeight` 突变与停顿。
- 保留暂停/继续、音乐开关、阅读全文、减少动态效果降级、无社交元素等已定规则。

### 真实浏览器 CDP 验证（Chrome 390×844 手机视口）
| 检查项 | 实测结果 |
|---|---|
| 连续匀速 | 每 0.5s `scrollTop` 增量 `[31,30,31,37,31,31,30]`，单调递增、无跳段 ✅ |
| 段落常显 | `visible === segs`（4/4），无发暗 ✅ |
| 到达结束 | `scrollTop=300/301`，结束文案「动态预览已结束」✅ |
| 滚动中暂停 | `116 -> 116`，`STOPPED=true` ✅ |
| 继续 | `116 -> 165`，`MOVING=true` ✅ |
| 视觉核查 | `stage5-h5-dynamic-scroll-mid.png`：正文清晰、当前段红色描边、无社交元素、无错乱 ✅ |

## 4. 内容展示规则核验
- 无作者/关注/点赞/评论/粉丝/相关推荐；底部仅收藏、分享（文章页）/ 暂停、音乐、阅读全文（动态页）。
- 音乐与朗读互斥、进度倍速、段落高亮、离开页面停止朗读均已实现；H5 自动刷新验证通过。

## 5. 结论
M7 H5 侧完成展示形式分流、悬浮播放器、信息图表渲染与 B 层匀速自然滚动，视觉与交互验收通过。
