import { resolve } from 'node:path'
import { createApp } from './app.ts'
import { openStore } from './store.ts'

const mobileMode = process.argv.includes('--mobile')
const port = mobileMode ? Number(process.env.MOBILE_PORT ?? 3001) : Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'
const configuredOrigin = process.env.APP_ORIGIN
const origin = configuredOrigin && new URL(configuredOrigin).origin
const store = openStore(process.env.DATABASE_PATH ?? 'data/planner.sqlite')
createApp(store, { origin, assets: resolve('dist') }).listen(port, host, () => {
  console.log(`Planner server listening on http://${host}:${port}`)
})
