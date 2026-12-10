import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { sameTaskTitle } from '../shared/plan.ts'
import type { DailyPlan, Task, TaskDetails } from '../shared/plan.ts'
import type { PlanChange } from './changes.ts'
import { routineStore } from './routines.ts'
import { readProgress } from './progress.ts'
import type { Routine } from '../shared/routines.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
import type { FocusTimerSession } from '../shared/focus-timer.ts'

interface Owner {
  id: string
  timeZone: string
}

const ownerId = 'owner'
export const sessionSeconds = 60 * 60 * 24 * 7
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

function generateCredentials(password = randomBytes(24).toString('base64url')) {
  const salt = randomBytes(16).toString('hex')
  return { password, salt, hash: scryptSync(password, salt, 64) }
}

function transaction<T>(db: DatabaseSync, work: () => T) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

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
    CREATE TABLE IF NOT EXISTS board_scenes (
      owner_id TEXT PRIMARY KEY REFERENCES owner(id),
      scene_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS focus_timer (
      owner_id TEXT PRIMARY KEY REFERENCES owner(id),
      session_json TEXT,
      updated_at INTEGER NOT NULL
    ) STRICT;
  `)

  transaction(db, () => {
    const version = db.prepare('PRAGMA user_version').get()?.user_version
    if (version === 0) {
      db.exec(`
        ALTER TABLE daily_plans ADD COLUMN accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0, 1));
        ALTER TABLE tasks ADD COLUMN optional INTEGER NOT NULL DEFAULT 0 CHECK (optional IN (0, 1));
        ALTER TABLE tasks ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1));
        PRAGMA user_version = 1;
      `)
    }
    if (version === 0 || version === 1) {
      db.exec(`
        CREATE TABLE routines (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL REFERENCES owner(id),
          title TEXT NOT NULL COLLATE NOCASE,
          estimated_minutes INTEGER CHECK (estimated_minutes > 0),
          target_quantity INTEGER NOT NULL CHECK (target_quantity > 0),
          optional INTEGER NOT NULL DEFAULT 0 CHECK (optional IN (0, 1)),
          schedule TEXT NOT NULL DEFAULT 'daily' CHECK (schedule IN ('daily', 'weekdays')),
          kind TEXT NOT NULL DEFAULT 'task' CHECK (kind IN ('task', 'instagram')),
          enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
          UNIQUE (owner_id, title)
        ) STRICT;
        ALTER TABLE tasks ADD COLUMN routine_id TEXT REFERENCES routines(id);
        ALTER TABLE tasks ADD COLUMN routine_step TEXT CHECK (routine_step IN ('record', 'edit'));
        CREATE UNIQUE INDEX task_per_routine ON tasks(plan_id, routine_id) WHERE routine_id IS NOT NULL;
        ALTER TABLE daily_plans ADD COLUMN commitment_target INTEGER CHECK (commitment_target > 0);
        PRAGMA user_version = 2;
      `)
    }
    if (version === 0 || version === 1 || version === 2) {
      db.exec(`
        CREATE TABLE ai_proposals (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL REFERENCES owner(id),
          plan_id TEXT NOT NULL REFERENCES daily_plans(id),
          proposal_json TEXT NOT NULL,
          created_at INTEGER NOT NULL
        ) STRICT;
        CREATE TABLE ai_proposal_receipts (
          owner_id TEXT NOT NULL REFERENCES owner(id),
          proposal_id TEXT NOT NULL,
          plan_id TEXT NOT NULL REFERENCES daily_plans(id),
          created_at INTEGER NOT NULL,
          PRIMARY KEY (owner_id, proposal_id)
        ) STRICT;
        PRAGMA user_version = 3;
      `)
    }
  })

  const findOwner = db.prepare('SELECT * FROM owner WHERE id = ?')
  const readTask = db.prepare('SELECT position, revision, target_quantity, completed_quantity, deleted, optional FROM tasks WHERE plan_id = ? AND id = ?')
  const readFocusTimer = db.prepare('SELECT session_json AS sessionJson, updated_at AS updatedAt FROM focus_timer WHERE owner_id = ?')
  const routines = routineStore(db)

  return {
    close: () => db.close(),
    createOwner(timeZone: string) {
      localDate(timeZone)
      const { password, salt, hash } = generateCredentials()
      const result = db.prepare('INSERT INTO owner VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING')
        .run(ownerId, salt, hash, timeZone)
      return result.changes === 1 ? password : null
    },
    resetOwnerPassword(password?: string) {
      const { password: nextPassword, salt, hash } = generateCredentials(password)
      return transaction(db, () => {
        const result = db.prepare('UPDATE owner SET salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, ownerId)
        if (result.changes === 0) return null
        db.prepare('DELETE FROM sessions WHERE owner_id = ?').run(ownerId)
        return nextPassword
      })
    },
    signIn(password: string) {
      const owner = findOwner.get(ownerId) as { salt: string; password_hash: Uint8Array } | undefined
      if (!owner || !timingSafeEqual(scryptSync(password, owner.salt, 64), owner.password_hash)) return null
      const token = randomBytes(32).toString('hex')
      const now = Date.now()
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
      const result = db.prepare(`
        INSERT INTO sessions (token_hash, owner_id, expires_at)
        SELECT ?, id, ? FROM owner WHERE id = ? AND salt = ? AND password_hash = ?
      `).run(tokenHash(token), now + sessionSeconds * 1000, ownerId, owner.salt, owner.password_hash)
      return result.changes === 1 ? token : null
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
    focusTimer(ownerId: string) {
      const row = readFocusTimer.get(ownerId) as { sessionJson: string | null; updatedAt: number } | undefined
      return { session: row?.sessionJson ? JSON.parse(row.sessionJson) as FocusTimerSession : null, updatedAt: row?.updatedAt ?? 0 }
    },
    saveFocusTimer(ownerId: string, session: FocusTimerSession | null) {
      db.prepare(`
        INSERT INTO focus_timer (owner_id, session_json, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(owner_id) DO UPDATE SET session_json = excluded.session_json,
          updated_at = MAX(focus_timer.updated_at + 1, excluded.updated_at)
      `).run(ownerId, session ? JSON.stringify(session) : null, Date.now())
      const row = readFocusTimer.get(ownerId) as { sessionJson: string | null; updatedAt: number } | undefined
      return { session: row?.sessionJson ? JSON.parse(row.sessionJson) as FocusTimerSession : null, updatedAt: row?.updatedAt ?? 0 }
    },
    readBoard(owner: Owner) {
      const row = db.prepare('SELECT scene_json, updated_at AS updatedAt FROM board_scenes WHERE owner_id = ?')
        .get(owner.id) as { scene_json: string; updatedAt: number } | undefined
      return row ? { scene: JSON.parse(row.scene_json) as unknown, updatedAt: row.updatedAt } : { scene: null, updatedAt: null }
    },
    saveBoard(owner: Owner, scene: unknown) {
      const updatedAt = Date.now()
      db.prepare(`
        INSERT INTO board_scenes (owner_id, scene_json, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(owner_id) DO UPDATE SET scene_json = excluded.scene_json, updated_at = excluded.updated_at
      `).run(owner.id, JSON.stringify(scene), updatedAt)
      return updatedAt
    },
    listRoutines: routines.list,
    seedRoutines(ownerId: string) {
      transaction(db, () => routines.seed(ownerId))
    },
    saveRoutine(ownerId: string, routine: Routine) {
      return transaction(db, () => routines.save(ownerId, routine))
    },
    saveProposal(ownerId: string, planId: string, proposal: PlannerProposal) {
      const serialized = JSON.stringify(proposal)
      transaction(db, () => {
        db.prepare('DELETE FROM ai_proposals WHERE created_at < ?').run(Date.now() - 24 * 60 * 60 * 1000)
        db.prepare('INSERT INTO ai_proposals (id, owner_id, plan_id, proposal_json, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(proposal.id, ownerId, planId, serialized, Date.now())
      })
    },
    confirmProposal(ownerId: string, planId: string, proposalId: string) {
      return transaction(db, () => {
        const existing = db.prepare('SELECT 1 FROM ai_proposal_receipts WHERE owner_id = ? AND proposal_id = ?')
          .get(ownerId, proposalId)
        if (existing) return { error: undefined, replayed: true }
        const row = db.prepare(`
          SELECT proposal_json AS proposalJson FROM ai_proposals
          WHERE id = ? AND owner_id = ? AND plan_id = ? AND created_at > ?
        `).get(proposalId, ownerId, planId, Date.now() - 24 * 60 * 60 * 1000) as { proposalJson: string } | undefined
        if (!row) return { error: 'This proposal expired. Generate a fresh review.', replayed: false }
        const proposal = JSON.parse(row.proposalJson) as PlannerProposal
        for (const progress of proposal.progress) {
          const task = db.prepare('SELECT revision, target_quantity, deleted FROM tasks WHERE id = ? AND plan_id = ?')
            .get(progress.taskId, planId) as { revision: number; target_quantity: number; deleted: number } | undefined
          if (!task || task.deleted || task.revision !== progress.revision || progress.completedQuantity > task.target_quantity) {
            return { error: 'A task changed after this review. Refresh Today and generate a new recap.', replayed: false }
          }
        }
        for (const task of proposal.tasks) {
          const titles = db.prepare('SELECT title FROM tasks WHERE plan_id = ? AND deleted = 0').all(planId) as { title: string }[]
          if (titles.some(existingTask => sameTaskTitle(existingTask.title, task.title))) {
            return { error: 'A suggested task is already on Today. Generate a fresh review.', replayed: false }
          }
        }
        const nextPosition = db.prepare('SELECT COALESCE(MAX(position), 0) AS position FROM tasks WHERE plan_id = ?')
        const insertTask = db.prepare(`
          INSERT INTO tasks (id, plan_id, title, estimated_minutes, target_quantity, next_step, optional, position)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        let position = Number((nextPosition.get(planId) as { position: number }).position)
        for (const task of proposal.tasks) {
          position += 1
          insertTask.run(task.taskId, planId, task.title, task.estimatedMinutes, task.targetQuantity, task.nextStep, Number(task.optional), position)
        }
        const updateProgress = db.prepare(`
          UPDATE tasks SET completed_quantity = ?, status = ?, revision = revision + 1
          WHERE id = ? AND plan_id = ?
        `)
        for (const progress of proposal.progress) {
          updateProgress.run(progress.completedQuantity, progress.completedQuantity === Number(
            (db.prepare('SELECT target_quantity FROM tasks WHERE id = ?').get(progress.taskId) as { target_quantity: number }).target_quantity,
          ) ? 'done' : 'pending', progress.taskId, planId)
        }
        db.prepare('INSERT INTO ai_proposal_receipts (owner_id, proposal_id, plan_id, created_at) VALUES (?, ?, ?, ?)')
          .run(ownerId, proposalId, planId, Date.now())
        db.prepare('DELETE FROM ai_proposals WHERE id = ?').run(proposalId)
        return { error: undefined, replayed: false }
      })
    },
    progress(owner: Owner, end?: string, now = new Date(), length = 7) {
      const today = localDate(owner.timeZone, now)
      return readProgress(db, owner.id, today, end && end < today ? end : today, length)
    },
    today(owner: Owner, now = new Date()): DailyPlan {
      const date = localDate(owner.timeZone, now)
      return transaction(db, () => {
        db.prepare('INSERT INTO daily_plans (id, owner_id, local_date) VALUES (?, ?, ?) ON CONFLICT(owner_id, local_date) DO NOTHING')
          .run(randomUUID(), owner.id, date)
        const plan = db.prepare(`
          SELECT id, local_date AS localDate, available_minutes AS availableMinutes, commitment,
            commitment_target AS commitmentTarget, accepted
          FROM daily_plans WHERE owner_id = ? AND local_date = ?
        `).get(owner.id, date) as Omit<DailyPlan, 'tasks' | 'accepted'> & { accepted: number }
        routines.populate(owner.id, plan.id, date)
        const tasks = db.prepare(`
          SELECT id, title, position, estimated_minutes AS estimatedMinutes,
            target_quantity AS targetQuantity, completed_quantity AS completedQuantity,
            status, next_step AS nextStep, revision, optional
          FROM tasks WHERE plan_id = ? AND deleted = 0 ORDER BY position
        `).all(plan.id) as unknown as (Omit<Task, 'optional'> & { optional: number })[]
        return { ...plan, accepted: Boolean(plan.accepted), tasks: tasks.map(task => ({ ...task, optional: Boolean(task.optional) })) }
      })
    },
    addTask(planId: string, taskId: string, task: TaskDetails) {
      db.prepare(`
        INSERT INTO tasks (id, plan_id, title, estimated_minutes, target_quantity, next_step, optional, position)
        SELECT ?, ?, ?, ?, ?, ?, ?, COALESCE(MAX(position), 0) + 1 FROM tasks WHERE plan_id = ?
        ON CONFLICT(id) DO NOTHING
      `).run(taskId, planId, task.title, task.estimatedMinutes, task.targetQuantity, task.nextStep, Number(task.optional), planId)
      const saved = db.prepare(`
        SELECT 1 FROM tasks WHERE id = ? AND plan_id = ? AND title = ?
          AND estimated_minutes IS ? AND target_quantity = ? AND next_step IS ? AND optional = ? AND deleted = 0
      `).get(taskId, planId, task.title, task.estimatedMinutes, task.targetQuantity, task.nextStep, Number(task.optional))
      return Boolean(saved)
    },
    changePlan(planId: string, change: PlanChange): string | undefined {
      return transaction(db, () => {
        if (change.action === 'availability') {
          db.prepare('UPDATE daily_plans SET available_minutes = ? WHERE id = ?').run(change.minutes, planId)
          return
        }
        if (change.action === 'accept') {
          db.prepare('UPDATE daily_plans SET accepted = ? WHERE id = ?').run(Number(change.accepted), planId)
          return
        }
        if (change.action === 'commitment') {
          const goal = change.id ? readTask.get(planId, change.id) : null
          if (change.id && (!goal || goal.deleted || goal.optional)) return 'Choose an active, required task as your goal.'
          const current = db.prepare('SELECT commitment FROM daily_plans WHERE id = ?').get(planId)
          if (change.id === current?.commitment) return
          db.prepare('UPDATE daily_plans SET commitment = ?, commitment_target = ? WHERE id = ?')
            .run(change.id, goal?.target_quantity ?? null, planId)
          return
        }
        const task = readTask.get(planId, change.id) as {
          position: number; revision: number; target_quantity: number; completed_quantity: number; deleted: number
        } | undefined
        if (!task) return 'This task is no longer available.'

        if (change.action === 'delete' || change.action === 'restore') {
          const deleted = Number(change.action === 'delete')
          if (task.deleted === deleted) return
          if (task.revision !== change.revision) return 'This task changed. Review it and try again.'
          db.prepare('UPDATE tasks SET deleted = ?, revision = revision + 1 WHERE id = ?').run(deleted, change.id)
          return
        }
        if (task.deleted) return 'This task was deleted.'

        if (change.action === 'move') {
          const neighbor = change.direction === 'up'
            ? db.prepare('SELECT id, position FROM tasks WHERE plan_id = ? AND deleted = 0 AND position < ? ORDER BY position DESC LIMIT 1')
            : db.prepare('SELECT id, position FROM tasks WHERE plan_id = ? AND deleted = 0 AND position > ? ORDER BY position LIMIT 1')
          const row = neighbor.get(planId, task.position) as { id: string; position: number } | undefined
          if (row?.id !== change.neighborId) return 'The task order changed. Review it and try again.'
          const move = db.prepare('UPDATE tasks SET position = ? WHERE id = ?')
          move.run(0, change.id)
          move.run(task.position, row.id)
          move.run(row.position, change.id)
          return
        }

        if (change.action === 'progress' && task.completed_quantity === change.amount) return
        if (task.revision !== change.revision) return 'This task changed. Review it and try again.'
        if (change.action === 'progress') {
          if (change.amount > task.target_quantity) return 'Progress exceeds the task target.'
          db.prepare('UPDATE tasks SET completed_quantity = ?, status = ?, revision = revision + 1 WHERE id = ?')
            .run(change.amount, change.amount === task.target_quantity ? 'done' : 'pending', change.id)
          return
        }

        const { title, estimatedMinutes, targetQuantity, nextStep, optional } = change.details
        if (targetQuantity < task.completed_quantity) return 'Reduce the completed count before lowering the target.'
        const goal = db.prepare('SELECT commitment_target FROM daily_plans WHERE id = ? AND commitment = ?')
          .get(planId, change.id)?.commitment_target
        if (typeof goal === 'number' && (optional || targetQuantity < goal)) {
          return 'Choose a different daily goal before changing this task.'
        }
        db.prepare(`
          UPDATE tasks SET title = ?, estimated_minutes = ?, target_quantity = ?, next_step = ?,
            optional = ?, status = ?, revision = revision + 1 WHERE id = ?
        `).run(title, estimatedMinutes, targetQuantity, nextStep, Number(optional),
          task.completed_quantity === targetQuantity ? 'done' : 'pending', change.id)
      })
    },
  }
}
