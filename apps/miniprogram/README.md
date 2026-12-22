# 微信小程序工程

遵循 `docs/CONTENT_EXPERIENCE_SPEC.md`（唯一执行基准），与 H5 保持一致的内容结构与核心交互。

## 导入方式
1. 打开微信开发者工具 → 导入项目 → 目录选择 `apps/miniprogram`。
2. AppID 可先用「测试号」，正式 AppID 由产品负责人在微信公众平台提供后填入 `project.config.json`。
3. 基础库版本建议 3.1.0+（见 `project.config.json` 的 `libVersion`）。

## 三层内容体验（与 H5 一致）
| 页面 | 对应 SPEC | 行为 |
|---|---|---|
| `pages/index` / `discover` / `section` | A 固定卡片 | 静态预览卡片（封面+标题+真实摘要+板块标签），不滚动、不发声；点击进入动态页 |
| `pages/dynamic` | B 动态展示 | `previewSegments` 分段平滑上移、暂停/继续、手动滚动接管、可选背景音乐（首次交互后启动、离页/切后台停止、单实例不叠加、加载失败降级）、减少动态效果静态降级、「阅读全文」入口 |
| `pages/article` | C 完整阅读 | `bodyBlocks` 结构化图文混排、信息来源与参考资料、正文结束、底部仅「收藏」「分享」 |
| `pages/library` | 个人知识库 | 收藏本地持久化（`wx.setStorageSync`），按已发布列表过滤展示，明确未跨设备同步 |

明确不做：作者头像/昵称/关注/粉丝、点赞、评论、相关推荐/猜你喜欢/延伸阅读、未经授权的音乐。

## API 对接方式
- `utils/api.js` 按 `packages/shared/src/contracts.ts` 的路径对接服务端，默认 `http://127.0.0.1:3001`（见 `app.js` 的 `globalData.apiBase`）。
- 仅读取已发布内容；无社交/点赞/相关推荐接口。
- 真机/上线需在微信公众平台配置 `request` 合法域名为已备案的 HTTPS 地址，并开启开发环境「不校验合法域名」用于本地联调。
- 服务端健康检查接口：`GET /api/health`；首页加载时会调用并显示数据来源（mock / real）。

## 说明
- 视觉为暂定 B「艺术编辑风」探索版，未最终定稿；全部内容为显式标注的模拟数据。
- 小程序端未在真机/微信开发者工具编译验证（需 AppID 与开发者工具环境）；已在本地完成 JSON/JS 语法校验与规则一致性检查。
