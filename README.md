# Global Knowledge App

本仓库是 Global Knowledge App 的唯一开发协作主仓库。

## 产品目标
建设一个面向用户的知识与信息服务小程序，并同步交付：
1. H5 本地演示站：用于产品流程、交互和视觉的实时预览。
2. Web 管理后台：与 H5 共用业务模型和 API 契约，同步开发。
3. 微信小程序：正式用户端。
4. 服务端：统一 API、数据模型、鉴权与业务逻辑。

## 协作规则
- 开发任务以 GitHub Issues 为准；开发结果通过分支和 Pull Request 回传。
- 开发前先阅读 `AGENTS.md` 与 `docs/PRODUCT_BRIEF.md`。
- H5、管理后台、微信小程序、服务端必须共享一致的产品定义和接口契约。
- 每个可演示阶段都要提供启动方式、测试结果、截图或录屏证据（如可行）。
- 不得把未实现的功能标记为完成；不得伪造测试结果。
- 高影响产品决策列为 Blocked，写明选项、利弊、推荐方案和影响，等待产品负责人拍板。

## 第一阶段骨架（Issue #1）

架构说明见 `ARCHITECTURE.md`，本地启动、测试与验收矩阵见 `docs/DEVELOPMENT.md`。

```bash
npm install
npm run build -w @gka/shared
npm run dev:server   # 3001  服务端
npm run dev:h5       # 5173  H5 演示站
npm run dev:admin    # 5174  管理后台
```

检查命令：`npm run typecheck`、`npm run test`、`npm run build`。演示账号 `admin / change-me`（仅本地模拟鉴权）。所有内容均为显式标注的模拟数据，非正式视觉规范。

