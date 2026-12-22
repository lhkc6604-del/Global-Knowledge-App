# 真实音频系统实施与测试报告

> 日期：2026-12-22
> 范围：H5 音频故障修复、服务端真实音频存储与流式输出、授权背景音乐落地、DeepSeek 文本分析、可插拔真实云 TTS 适配层
> 结论先行：**H5「播放中但无声」故障已根除（真实 `<audio>` 事件驱动 + 真实音频文件 + Range 流）；授权背景音乐已真实可播放；DeepSeek 已真实接入用于三候选声音文本分析。但文章整篇 AI 朗读仍未真实出声——DeepSeek 不提供 TTS 能力，真实云 TTS 密钥仍缺失，按约定如实报告，绝不伪造完成。**

---

## 一、两项输入资源核验

| 资源 | 实测结果 | 结论 |
|---|---|---|
| `sk-2b27...483e` | 实测为 **DeepSeek** 密钥（余额 ¥50.97，可用模型 `deepseek-flash` / `deepseek-v4-pro`）；`/v1/audio/speech`、`/v1/tts` 等所有音频端点均返回 404 | ✅ 真实有效，但 **仅文本/多模态对话，不提供 TTS** |
| `audio.mp3` | 250,029 字节，MPEG-2 Layer III，16kHz / 64kbps，约 31.25 秒，ID3v2.4 | ✅ 真实可播放音频已作为授权背景音乐落盘 |

---

## 二、已真实完成（不依赖真实 TTS 密钥）

| 模块 | 实现 | 验证 |
|---|---|---|
| P0 H5 真实播放器 | `AudioPlayerBar.vue` 改为真实 `<audio>` 事件驱动，去掉 `setInterval` 模拟；监听 loadstart/loadedmetadata/canplay/playing/pause/waiting/stalled/error/ended/timeupdate；真实 currentTime/duration/playbackRate；±15s、真实倍速/进度、正文同步高亮；开发诊断面板（readyState/networkState/errorCode） | 构建通过 |
| P0 协同与降级 | 占位地址经 `isPlayableAudioUrl` 判为未就绪，如实报错「未生成真实音频」，绝不假装播放 | R4 测试通过 |
| P1 音频存储与流 | 授权音乐落盘 `apps/server/assets/bgm-licensed-001.mp3` 并作为媒体资产幂等入 SQLite；`/api/media/:id/file` 支持 Content-Type/Content-Length/Accept-Ranges/HTTP Range 206/非法范围 416 | R1/R2 实测通过 |
| P1 上传校验 | `media_assets` 支持 `kind='audio'`；文件头 `detectAudioFormat` 拒绝文本/空文件冒充；音频须填来源与授权说明 | R3 测试通过 |
| P1 质检去假阳性 | `voiceQuality` 新增 `realAudioReady` 如实披露是否真实音频；占位地址在明细中标注「占位地址（不可真实播放）」；`passed` 保留兼容决策 D 元数据契约 | R4 测试通过 |
| P4 授权背景音乐 | `DEMO_AUDIO` 指向 `/api/media/bgm-licensed-001/file`，动态图文页真实 `<audio loop preload="metadata">`，真实出声；后台媒体页支持音频上传与试听 | H5 代理实测 200 / 206 |
| P2 DeepSeek 文本分析 | `POST /api/admin/articles/:id/voice/recommend` 真实调用 DeepSeek 分析文章、返回三个候选声音（风格/语速/停顿/理由），明确标注 `kind: text-analysis-only` | 实测返回 3 个高质量候选 |
| P2 可插拔云 TTS | `cloudTtsAdapter.ts` 实现 OpenAI 兼容 `/v1/audio/speech`（官方授权音色与参数，严禁克隆真人）；须 5 项环境变量齐备才启用；生成音频经文件头校验后落盘为真实媒体资产 | R5/R6 测试通过 |
| 能力状态透明 | `GET /api/admin/audio/capabilities` 如实披露真实 TTS / DeepSeek / 授权背景音乐状态，后台语音管理页顶部展示 | 实测通过 |

---

## 三、测试汇总

| 套件 | 结果 |
|---|---|
| `@gka/shared` | 8/8 通过 |
| `@gka/server`（含 6 项真实音频专项 R1–R6） | 31/31 通过 |
| `typecheck` / `lint` / `build`（4 个 workspace） | 全绿 |
| 真实 SQLite E2E（实服务 3001） | 健康、能力状态、DeepSeek 分析、背景音乐流全通过 |
| H5 代理（5173）音频链路 | `GET /api/media/bgm-licensed-001/file` 200，Content-Type `audio/mpeg`，Content-Length 250029；Range 206 返回 1024 字节 |

---

## 四、仍未解除的阻塞（如实报告，不伪造）

| 缺失项 | 影响 | 需产品负责人提供 |
|---|---|---|
| **真实云 TTS 密钥**（支持 `/v1/audio/speech` 或官方 TTS API 的服务，如 Azure OpenAI TTS、SiliconFlow、阿里云 CosyVoice、ElevenLabs 等） | 文章 AI 朗读仍是占位 TTS（`https://example.invalid/mock-tts-audio.mp3`），无法真实合成整篇播客级语音；后台「确认识别音色并生成整篇音频」无法真实出声 | `TTS_BASE_URL` / `TTS_API_KEY` / `TTS_MODEL` / `TTS_VOICE` / `TTS_PROVIDER`，并确认仅用官方授权音色 |
| 授权背景音乐授权范围确认 | 已按负责人拍板使用 `audio.mp3`，但文件名与 ID3 未含授权类型说明 | 确认该音频的授权类型（自有版权 / CC / 已获授权）以便归档 |

> 填入真实云 TTS 环境变量后，无需改动任何上层代码：后台「按最新正文生成语音」将真实调用云 TTS、落盘音频、绑定正文版本，H5 悬浮播放器即刻真实播报文章正文，版本一致与发布门禁自动生效。严禁把 DeepSeek 密钥填入 `TTS_API_KEY`（它不提供音频端点）。

---

## 五、密钥安全

- DeepSeek 密钥仅写入本地 `.env`（已被 `.gitignore` 忽略，不进入 Git / GitHub）。
- `.env.example` 仅含空占位与说明，不含任何真实密钥。
- 服务端所有密钥均从环境变量读取，代码中零硬编码。
