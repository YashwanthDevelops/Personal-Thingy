import { resolve } from 'node:path'
import { createApp } from './app.ts'
import { openStore } from './store.ts'

const mobileMode = process.argv.includes('--mobile')
const port = Number(process.env.PORT ?? (mobileMode ? 3001 : 3000))
const host = process.env.HOST ?? '127.0.0.1'
const configuredOrigin = process.env.APP_ORIGIN ?? process.env.RENDER_EXTERNAL_URL
const origin = configuredOrigin && new URL(configuredOrigin).origin
const store = openStore(process.env.DATABASE_PATH ?? 'data/planner.sqlite')
createApp(store, { origin, assets: resolve('dist') }).listen(port, host, () => {
  console.log(`Planner server listening on http://${host}:${port}`)
})
