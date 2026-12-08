import { resolve } from 'node:path'
import { createApp } from './app.ts'
import { openStore } from './store.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'
const origin = process.env.APP_ORIGIN && new URL(process.env.APP_ORIGIN).origin
const store = openStore(process.env.DATABASE_PATH ?? 'data/planner.sqlite')
createApp(store, { origin, assets: resolve('dist') }).listen(port, host, () => {
  console.log(`Planner server listening on http://${host}:${port}`)
})
