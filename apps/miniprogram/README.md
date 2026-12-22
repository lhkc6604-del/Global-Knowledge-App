# 微信小程序工程骨架

## 导入方式
1. 打开微信开发者工具 → 导入项目 → 目录选择 `apps/miniprogram`。
2. AppID 可先用「测试号」，正式 AppID 由产品负责人在微信公众平台提供后填入 `project.config.json`。
3. 基础库版本建议 3.1.0+（见 `project.config.json` 的 `libVersion`）。

## API 对接方式
- `utils/api.js` 按 `packages/shared/src/contracts.ts` 的路径对接服务端，默认 `http://127.0.0.1:3001`（见 `app.js` 的 `globalData.apiBase`）。
- 真机/上线需在微信公众平台配置 `request` 合法域名为已备案的 HTTPS 地址，并开启开发环境「不校验合法域名」用于本地联调。
- 服务端健康检查接口：`GET /api/health`；首页加载时会调用并显示数据来源（mock / real）。

## 说明
- 本工程为骨架，页面为占位内容，不代表已上线的正式小程序。
- 视觉定稿、正式内容源、登录与数据政策待产品拍板，见决策 Issue。
