export interface ServerConfig {
  port: number
  nodeEnv: string
  dataSource: 'mock' | 'real'
  adminDemoUser: string
  adminDemoPassword: string
  /** 第五阶段：发布后同步延迟毫秒数（决策 C，默认 60000） */
  syncDelayMs: number
  /** 第五阶段：SQLite 数据库文件路径（决策 E） */
  sqlitePath: string
  /** DeepSeek 密钥（仅用于文章分析文本能力，不提供 TTS） */
  deepseekApiKey: string
  deepseekBaseUrl: string
  deepseekModel: string
  /** 真实云 TTS 服务商配置（OpenAI 兼容 /v1/audio/speech，仅官方授权音色与参数） */
  ttsProvider: string
  ttsBaseUrl: string
  ttsApiKey: string
  ttsModel: string
  ttsVoice: string
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT || 3001),
    nodeEnv: env.NODE_ENV || 'development',
    dataSource: env.DATA_SOURCE === 'real' ? 'real' : 'mock',
    adminDemoUser: env.ADMIN_DEMO_USER || 'admin',
    adminDemoPassword: env.ADMIN_DEMO_PASSWORD || 'change-me',
    syncDelayMs: env.SYNC_DELAY_MS !== undefined ? Number(env.SYNC_DELAY_MS) : 60_000,
    sqlitePath: env.SQLITE_PATH || './data/gka.sqlite',
    deepseekApiKey: env.DEEPSEEK_API_KEY || '',
    deepseekBaseUrl: (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''),
    deepseekModel: env.DEEPSEEK_MODEL || 'deepseek-flash',
    ttsProvider: env.TTS_PROVIDER || '',
    ttsBaseUrl: (env.TTS_BASE_URL || '').replace(/\/$/, ''),
    ttsApiKey: env.TTS_API_KEY || '',
    ttsModel: env.TTS_MODEL || '',
    ttsVoice: env.TTS_VOICE || '',
  }
}

/** 是否已配置真实云 TTS（必须同时具备服务地址、密钥、模型、官方音色） */
export function hasRealTts(cfg: ServerConfig): boolean {
  return Boolean(cfg.ttsBaseUrl && cfg.ttsApiKey && cfg.ttsModel && cfg.ttsVoice)
}
