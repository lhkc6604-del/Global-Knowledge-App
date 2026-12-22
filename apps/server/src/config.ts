export interface ServerConfig {
  port: number
  nodeEnv: string
  dataSource: 'mock' | 'real'
  adminDemoUser: string
  adminDemoPassword: string
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT || 3001),
    nodeEnv: env.NODE_ENV || 'development',
    dataSource: env.DATA_SOURCE === 'real' ? 'real' : 'mock',
    adminDemoUser: env.ADMIN_DEMO_USER || 'admin',
    adminDemoPassword: env.ADMIN_DEMO_PASSWORD || 'change-me',
  }
}
