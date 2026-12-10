import express from 'express'
import { activityDays } from '../shared/progress.ts'
import { z } from 'zod'
import type { Request } from 'express'
import { join } from 'node:path'
import { changeSchema, routineSchema, taskCreation, uuid } from './changes.ts'
import { propose } from './ai.ts'
import { sessionSeconds } from './store.ts'
import type { openStore } from './store.ts'

const cookieName = 'planner_session'

function sessionToken(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)planner_session=([0-9a-f]{64})(?:;|$)/)?.[1] ?? ''
}

export function createApp(store: ReturnType<typeof openStore>, options: { origin?: string; assets?: string } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.get('/healthz', (_req, res) => res.status(200).send('ok'))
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
  let retryAfter = 0
  let failures = 0
  api.post('/session', express.json({ limit: '12kb' }), (req, res) => {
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
    const token = typeof password === 'string' && password.length >= 4 && password.length <= 128 ? store.signIn(password) : null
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

  api.use((req, res, next) => {
    const limit = req.path === '/board' && req.method === 'POST' ? '45mb' : '12kb'
    express.json({ limit })(req, res, next)
  })

  api.get('/today', (_req, res) => {
    res.json(store.today(res.locals.owner))
  })

  api.get('/timer', (_req, res) => {
    res.json(store.focusTimer(res.locals.owner.id))
  })

  api.post('/timer', (req, res) => {
    const timerSession = z.object({
      totalMs: z.number().int().min(60_000).max(10_800_000),
      remainingMs: z.number().int().min(0).max(10_800_000),
      deadline: z.number().int().positive().nullable(),
      task: z.string().trim().min(1).max(160),
      taskId: uuid.nullable(),
    }).refine(session => session.remainingMs <= session.totalMs).nullable().safeParse(req.body?.session)
    if (!timerSession.success) {
      res.status(400).json({ error: 'Check the focus timer values and try again.' })
      return
    }
    res.json(store.saveFocusTimer(res.locals.owner.id, timerSession.data))
  })

  api.get('/board', (_req, res) => {
    res.json(store.readBoard(res.locals.owner))
  })

  api.post('/board', (req, res) => {
    const scene = z.object({
      elements: z.array(z.record(z.string(), z.unknown())).max(50_000),
      appState: z.record(z.string(), z.unknown()).optional(),
      files: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().safeParse(req.body?.scene)
    if (!scene.success) {
      res.status(400).json({ error: 'This drawing could not be saved. Check it and try again.' })
      return
    }
    res.json({ updatedAt: store.saveBoard(res.locals.owner, scene.data) })
  })

  api.get('/progress', (req, res) => {
    const activity = req.query.range === 'activity'
    const end = z.iso.date().refine(date => date >= (activity ? '0001-07-01' : '0001-01-07')).optional().safeParse(req.query.end)
    if (!end.success) {
      res.status(400).json({ error: 'Choose a valid date range.' })
      return
    }
    res.json(store.progress(res.locals.owner, end.data, undefined, activity ? activityDays : 7))
  })

  api.get('/routines', (_req, res) => {
    res.json(store.listRoutines(res.locals.owner.id))
  })

  api.get('/ai/status', (_req, res) => {
    res.json({ enabled: process.env.GEMINI_ENABLED === 'true' && Boolean(process.env.GEMINI_API_KEY) })
  })

  api.post('/ai/propose', async (req, res) => {
    const input = z.object({ planId: uuid, mode: z.enum(['morning', 'recap']), note: z.string().trim().min(1).max(3000) })
      .safeParse(req.body)
    if (!input.success) {
      res.status(400).json({ error: 'Add a note of up to 3,000 characters and try again.' })
      return
    }
    const owner = res.locals.owner
    const plan = store.today(owner)
    if (plan.id !== input.data.planId) {
      res.status(409).json({ error: 'Today changed. Refresh the plan and try again.', plan })
      return
    }
    try {
      const proposal = await propose(input.data.mode, input.data.note, plan)
      store.saveProposal(owner.id, plan.id, proposal)
      res.json(proposal)
    } catch (error) {
      const failure = error as { status?: number; message?: string }
      const status = [429, 502, 503].includes(failure.status ?? 0) ? failure.status! : 503
      res.status(status).json({ error: failure.message ?? 'The assistant is unavailable. Your note is still here; continue manually.' })
    }
  })

  api.post('/ai/confirm', (req, res) => {
    const input = z.object({ planId: uuid, proposalId: uuid }).safeParse(req.body)
    if (!input.success) {
      res.status(400).json({ error: 'Refresh the plan and review the proposal again.' })
      return
    }
    const owner = res.locals.owner
    const plan = store.today(owner)
    if (plan.id !== input.data.planId) {
      res.status(409).json({ error: 'Today changed. Refresh the plan and review again.', plan })
      return
    }
    const result = store.confirmProposal(owner.id, plan.id, input.data.proposalId)
    if (result.error) {
      res.status(409).json({ error: result.error, plan })
      return
    }
    res.json({ plan: store.today(owner), replayed: result.replayed })
  })

  api.post('/routines/starter', (_req, res) => {
    const owner = res.locals.owner
    store.seedRoutines(owner.id)
    res.json({ routines: store.listRoutines(owner.id), plan: store.today(owner) })
  })

  api.post('/routines/save', (req, res) => {
    const routine = routineSchema.safeParse(req.body)
    if (!routine.success) {
      res.status(400).json({ error: 'Check the routine name, estimate, and target.' })
      return
    }
    const owner = res.locals.owner
    const error = store.saveRoutine(owner.id, routine.data)
    if (error) {
      res.status(409).json({ error })
      return
    }
    res.json({ routines: store.listRoutines(owner.id), plan: store.today(owner) })
  })

  api.post('/today/tasks', (req, res) => {
    const task = taskCreation.safeParse(req.body)
    if (!task.success) {
      res.status(400).json({ error: 'Check the task name, estimate, and target.' })
      return
    }
    const now = new Date()
    const owner = res.locals.owner
    const plan = store.today(owner, now)
    if (task.data.planId !== plan.id) {
      res.status(409).json({ error: 'A new day has started. Review Today and try again.', plan })
      return
    }
    if (!store.addTask(plan.id, task.data.taskId, task.data)) {
      res.status(409).json({ error: 'That task was already saved. Review Today and try again.', plan })
      return
    }
    res.status(201).json(store.today(owner, now))
  })

  api.post('/today/change', (req, res) => {
    const change = changeSchema.safeParse(req.body)
    if (!change.success || !uuid.safeParse(req.body?.planId).success) {
      res.status(400).json({ error: 'Check the values and try again.' })
      return
    }
    const owner = res.locals.owner
    const now = new Date()
    const plan = store.today(owner, now)
    const error = req.body.planId !== plan.id
      ? 'A new day has started. Review Today and try again.'
      : store.changePlan(plan.id, change.data)
    if (error) {
      res.status(409).json({ error, plan })
      return
    }
    res.json(store.today(owner, now))
  })

  api.use((_req, res) => {
    res.status(404).json({ error: 'This action is unavailable.' })
  })
  app.use((error: { status?: number }, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error.status === 400 || error.status === 413) {
      const message = error.status === 413 && req.path === '/api/board'
        ? 'This drawing is too large to save. Remove large images and try again.'
        : 'The request could not be read.'
      res.status(error.status).json({ error: message })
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
