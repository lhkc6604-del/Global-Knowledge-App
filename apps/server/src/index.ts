import { createApp } from './app.js'
import { loadConfig } from './config.js'

const cfg = loadConfig()
const app = createApp(cfg)

app.listen(cfg.port, () => {
  console.log(`[gka-server] listening on http://localhost:${cfg.port} (dataSource=${cfg.dataSource})`)
})
