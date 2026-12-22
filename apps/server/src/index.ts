import { createApp } from './app.js'
import { loadConfig } from './config.js'
import { createSqliteStore, createStore } from './data/store.js'

const cfg = loadConfig()
const store = cfg.dataSource === 'real'
  ? createSqliteStore(cfg.sqlitePath, { syncDelayMs: cfg.syncDelayMs })
  : createStore({ syncDelayMs: cfg.syncDelayMs })
const app = createApp(cfg, store)

// 第五阶段：一分钟同步机制——每 5 秒检查到期且版本一致的待同步文章
const syncTimer = setInterval(() => {
  const n = store.syncTick()
  if (n > 0) console.log(`[gka-server] sync tick: ${n} article(s) visible`)
  const s = store.scheduleTick()
  if (s > 0) console.log(`[gka-server] schedule tick: ${s} article(s) published`)
}, 5000)
syncTimer.unref()

app.listen(cfg.port, () => {
  console.log(`[gka-server] listening on http://localhost:${cfg.port} (dataSource=${cfg.dataSource}, syncDelayMs=${cfg.syncDelayMs})`)
})
