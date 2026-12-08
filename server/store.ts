import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { DailyPlan, Task } from '../shared/plan.ts'

const ownerId = 'owner'
export const sessionSeconds = 60 * 60 * 24 * 7
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

export function localDate(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function openStore(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path, { timeout: 5000 })
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS owner (
      id TEXT PRIMARY KEY CHECK (id = 'owner'),
      salt TEXT NOT NULL,
      password_hash BLOB NOT NULL,
      time_zone TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES owner(id),
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS daily_plans (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES owner(id),
      local_date TEXT NOT NULL,
      available_minutes INTEGER CHECK (available_minutes >= 0),
      commitment TEXT,
      UNIQUE (owner_id, local_date)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES daily_plans(id),
      title TEXT NOT NULL,
      position INTEGER NOT NULL,
      estimated_minutes INTEGER CHECK (estimated_minutes > 0),
      target_quantity INTEGER NOT NULL DEFAULT 1 CHECK (target_quantity > 0),
      completed_quantity INTEGER NOT NULL DEFAULT 0 CHECK (completed_quantity BETWEEN 0 AND target_quantity),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
      next_step TEXT,
      revision INTEGER NOT NULL DEFAULT 1,
      UNIQUE (plan_id, position)
    ) STRICT;
  `)

  const findOwner = db.prepare('SELECT * FROM owner WHERE id = ?')

  return {
    close: () => db.close(),
    createOwner(timeZone: string) {
      localDate(timeZone)
      const password = randomBytes(24).toString('base64url')
      const salt = randomBytes(16).toString('hex')
      const result = db.prepare('INSERT INTO owner VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING')
        .run(ownerId, salt, scryptSync(password, salt, 64), timeZone)
      return result.changes === 1 ? password : null
    },
    signIn(password: string) {
      const owner = findOwner.get(ownerId) as { salt: string; password_hash: Uint8Array } | undefined
      if (!owner || !timingSafeEqual(scryptSync(password, owner.salt, 64), owner.password_hash)) return null
      const token = randomBytes(32).toString('hex')
      const now = Date.now()
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(tokenHash(token), ownerId, now + sessionSeconds * 1000)
      return token
    },
    findSession(token: string) {
      return db.prepare(`
        SELECT owner.id, owner.time_zone AS timeZone FROM owner
        JOIN sessions ON sessions.owner_id = owner.id
        WHERE sessions.token_hash = ? AND sessions.expires_at > ?
      `).get(tokenHash(token), Date.now()) as { id: string; timeZone: string } | undefined
    },
    signOut(token: string) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash(token))
    },
    today(owner: { id: string; timeZone: string }, now = new Date()): DailyPlan {
      const date = localDate(owner.timeZone, now)
      db.prepare('INSERT INTO daily_plans (id, owner_id, local_date) VALUES (?, ?, ?) ON CONFLICT(owner_id, local_date) DO NOTHING')
        .run(randomUUID(), owner.id, date)
      const plan = db.prepare(`
        SELECT id, local_date AS localDate, available_minutes AS availableMinutes, commitment
        FROM daily_plans WHERE owner_id = ? AND local_date = ?
      `).get(owner.id, date) as Omit<DailyPlan, 'tasks'>
      const tasks = db.prepare(`
        SELECT id, title, position, estimated_minutes AS estimatedMinutes,
          target_quantity AS targetQuantity, completed_quantity AS completedQuantity,
          status, next_step AS nextStep, revision
        FROM tasks WHERE plan_id = ? ORDER BY position
      `).all(plan.id) as unknown as Task[]
      return { ...plan, tasks }
    },
    addTask(planId: string, taskId: string, title: string) {
      db.prepare(`
        INSERT INTO tasks (id, plan_id, title, position)
        SELECT ?, ?, ?, COALESCE(MAX(position), 0) + 1 FROM tasks WHERE plan_id = ?
        ON CONFLICT(id) DO NOTHING
      `).run(taskId, planId, title, planId)
      const saved = db.prepare('SELECT 1 FROM tasks WHERE id = ? AND plan_id = ? AND title = ?').get(taskId, planId, title)
      return Boolean(saved)
    },
  }
}
