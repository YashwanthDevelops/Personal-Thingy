import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { starterRoutines } from '../shared/routines.ts'
import type { Routine } from '../shared/routines.ts'

export function routineStore(db: DatabaseSync) {
  type Row = Omit<Routine, 'optional' | 'enabled'> & { optional: number; enabled: number }

  function list(ownerId: string) {
    const rows = db.prepare(`
      SELECT id, title, target_quantity AS targetQuantity, estimated_minutes AS estimatedMinutes,
        optional, schedule, kind, enabled FROM routines WHERE owner_id = ? ORDER BY rowid
    `).all(ownerId) as unknown as Row[]
    return rows.map(row => ({ ...row, optional: Boolean(row.optional), enabled: Boolean(row.enabled) }))
  }

  return {
    list,
    seed(ownerId: string) {
      const insert = db.prepare(`
        INSERT INTO routines (id, owner_id, title, estimated_minutes, target_quantity, optional, kind)
        VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(owner_id, title) DO NOTHING
      `)
      for (const { title, estimatedMinutes, targetQuantity = 1, optional = false, kind = 'task' } of starterRoutines) {
        insert.run(randomUUID(), ownerId, title, estimatedMinutes ?? null, targetQuantity, Number(optional), kind)
      }
    },
    save(ownerId: string, routine: Routine) {
      const duplicate = db.prepare('SELECT 1 FROM routines WHERE owner_id = ? AND title = ? AND id <> ?')
        .get(ownerId, routine.title, routine.id)
      if (duplicate) return 'A routine already uses that name.'
      const result = db.prepare(`
        INSERT INTO routines (id, owner_id, title, estimated_minutes, target_quantity, optional, schedule, kind, enabled)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET title = excluded.title, estimated_minutes = excluded.estimated_minutes,
          target_quantity = excluded.target_quantity, optional = excluded.optional, schedule = excluded.schedule,
          enabled = excluded.enabled WHERE routines.owner_id = excluded.owner_id AND routines.kind = excluded.kind
      `).run(routine.id, ownerId, routine.title, routine.estimatedMinutes, routine.targetQuantity,
        Number(routine.optional), routine.schedule, routine.kind, Number(routine.enabled))
      if (result.changes === 0) return 'This routine changed. Review it and try again.'
    },
    populate(ownerId: string, planId: string, date: string) {
      const weekday = new Date(date).getUTCDay()
      const exists = db.prepare('SELECT 1 FROM tasks WHERE plan_id = ? AND routine_id = ?')
      const previousStep = db.prepare(`
        SELECT tasks.routine_step AS step FROM tasks
        JOIN daily_plans ON daily_plans.id = tasks.plan_id
        WHERE daily_plans.owner_id = ? AND daily_plans.local_date < ?
          AND tasks.routine_id = ? AND tasks.status = 'done' AND tasks.deleted = 0
        ORDER BY daily_plans.local_date DESC LIMIT 1
      `)
      const adopt = db.prepare(`
        UPDATE tasks SET routine_id = ?, routine_step = ? WHERE id = (
          SELECT id FROM tasks WHERE plan_id = ? AND routine_id IS NULL AND deleted = 0
            AND title = ? COLLATE NOCASE ORDER BY position LIMIT 1
        )
      `)
      const insert = db.prepare(`
        INSERT INTO tasks (id, plan_id, title, position, estimated_minutes, target_quantity, optional, routine_id, routine_step)
        SELECT ?, ?, ?, COALESCE(MAX(position), 0) + 1, ?, ?, ?, ?, ? FROM tasks WHERE plan_id = ?
      `)
      for (const routine of list(ownerId)) {
        if (!routine.enabled || (routine.schedule === 'weekdays' && (weekday === 0 || weekday === 6))) continue
        if (exists.get(planId, routine.id)) continue
        const step = routine.kind === 'instagram'
          ? previousStep.get(ownerId, date, routine.id)?.step === 'record' ? 'edit' : 'record'
          : null
        const title = step === 'record' ? 'Record Instagram' : step === 'edit' ? 'Edit Instagram' : routine.title
        if (adopt.run(routine.id, step, planId, title).changes > 0) continue
        insert.run(randomUUID(), planId, title, routine.estimatedMinutes, routine.targetQuantity,
          Number(routine.optional), routine.id, step, planId)
      }
    },
  }
}
