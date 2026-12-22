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
  }
}
