# 第五阶段 · 模块测试报告 M3：后台展示形式与内容编辑

> 测试日期：2026-12-22（GMT+8）｜依赖：M1、M2｜结论：**通过**

## 1. 模块范围
- `apps/admin/src/views/ArticleEditorView.vue`：
  - 新增「普通图文 / 动态图文」单选必填（互斥），并提示 AI 语音朗读为全文章必备、不随展示形式改变。
  - 新增信息图表块编辑：图表类型、标题、数据行、口径、单位、时间范围、数据来源说明、朗读文字替代描述。
  - 保存前校验：`displayMode` 必填、动态图文至少 1 段预览文字、图表块必填口径/来源/朗读替代文本及至少 1 行数据、来源信息必填。
  - 保存后从服务端返回刷新语音与同步状态（`syncStateFromArticle`）。
- `apps/admin/src/views/ContentView.vue`：补齐 `voice_generate`、`sync` 动作标签。
- `apps/admin/src/styles/admin.css`：新增语音状态与分段预览样式。

## 2. 测试命令与结果
| 命令 | 结果 |
|---|---|
| `npm run typecheck -w @gka/admin` | 通过 |
| `npm run build -w @gka/admin` | 通过 |
| `npm run test -w @gka/server` | **19/19 通过**（后台提交的数据契约由服务端强校验） |

### 视觉验收截图
- `docs/screenshots/stage5-admin-content.png`：文章列表、状态、操作按钮正常，无错乱。
- `docs/screenshots/stage5-admin-editor.png`：编辑器展示形式单选与分区结构正常。
- `docs/screenshots/stage5-admin-voice.png`：AI 语音朗读分区状态/版本/哈希/版本一致/同步状态/分段预览正常。

## 3. 校验规则核验
- 展示形式二选一必填：服务端 + 前端双重校验，缺失/非法值均拒绝（对应 `M1：展示形式必填且只能二选一`）。
- 图表块 `sourceNote` 与 `altText` 必填：服务端 `validateBodyBlocks()` + 前端 `save()` 双重校验通过。
- 后台列表与编辑回显正确（真实浏览器登录态截图确认）。

## 4. 结论
M3 后台展示形式与信息图表编辑完成，校验与回显正确，可进入 M4/M5。
