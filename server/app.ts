import express from 'express'
import type { Request } from 'express'
import { join } from 'node:path'
import { taskTitleLimit } from '../shared/plan.ts'
import { sessionSeconds } from './store.ts'
import type { openStore } from './store.ts'

const cookieName = 'planner_session'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function sessionToken(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)planner_session=([0-9a-f]{64})(?:;|$)/)?.[1] ?? ''
}

export function createApp(store: ReturnType<typeof openStore>, options: { origin?: string; assets?: string } = {}) {
  const app = express()
  app.disable('x-powered-by')
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: options.origin?.startsWith('https:') ?? false,
    path: '/',
  }
  const api = express.Router()
  app.use('/api', api)

  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const origin = options.origin ?? `http://${req.get('host')}`
    if (req.method === 'POST' && req.get('origin') !== origin) {
      res.status(403).json({ error: 'Open the planner from its configured address.' })
      return
    }
    next()
  })
  api.use(express.json({ limit: '4kb' }))

  let retryAfter = 0
  let failures = 0
  api.post('/session', (req, res) => {
    if (Date.now() >= retryAfter) {
      failures = 0
      retryAfter = Date.now() + 60_000
    }
    if (failures >= 8) {
      res.set('Retry-After', String(Math.ceil((retryAfter - Date.now()) / 1000)))
      res.status(429).json({ error: 'Too many attempts. Try again in a minute.' })
      return
    }
    const password: unknown = req.body?.password
    const token = typeof password === 'string' && password.length === 32 ? store.signIn(password) : null
    if (!token) {
      failures += 1
      res.status(401).json({ error: 'That password didn’t match.' })
      return
    }
    failures = 0
    const previousToken = sessionToken(req)
    if (previousToken) store.signOut(previousToken)
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionSeconds * 1000 }).sendStatus(204)
  })

  api.post('/sign-out', (req, res) => {
    const token = sessionToken(req)
    if (token) store.signOut(token)
    res.clearCookie(cookieName, cookieOptions).sendStatus(204)
  })

  api.use((req, res, next) => {
    const token = sessionToken(req)
    const owner = token && store.findSession(token)
    if (!owner) {
      res.status(401).json({ error: 'Sign in to open your plan.' })
      return
    }
    res.locals.owner = owner
    next()
  })

  api.get('/today', (_req, res) => {
    res.json(store.today(res.locals.owner))
  })

  api.post('/today/tasks', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : ''
    const taskId: unknown = req.body?.taskId
    if (!title || title.length > taskTitleLimit || typeof taskId !== 'string' || !uuidPattern.test(taskId)) {
      res.status(400).json({ error: `Enter a task name of 1–${taskTitleLimit} characters.` })
      return
    }
    const now = new Date()
    const owner = res.locals.owner
    const plan = store.today(owner, now)
    if (req.body.planId !== plan.id) {
      res.status(409).json({ error: 'A new day has started. Review Today and try again.' })
      return
    }
    if (!store.addTask(plan.id, taskId, title)) {
      res.status(409).json({ error: 'That task was already saved. Review Today and try again.' })
      return
    }
    res.status(201).json(store.today(owner, now))
  })

  api.use((_req, res) => {
    res.status(404).json({ error: 'This action is unavailable.' })
  })
  app.use((error: { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error.status === 400 || error.status === 413) {
      res.status(error.status).json({ error: 'The request could not be read.' })
      return
    }
    console.error(error)
    res.status(500).json({ error: 'The planner could not save or load. Try again.' })
  })

  if (options.assets) {
    app.use(express.static(options.assets))
    app.get('/', (_req, res) => res.sendFile(join(options.assets!, 'index.html')))
  }
  return app
}
