import type { DatabaseSync } from 'node:sqlite'
import { shiftDate } from '../shared/progress.ts'
import type { ActivityProgress, Outcome, ProgressDay } from '../shared/progress.ts'

export function readProgress(db: DatabaseSync, ownerId: string, today: string, end: string, length = 7): ActivityProgress {
  const start = shiftDate(end, 1 - length)
  const dates = db.prepare(`
    SELECT local_date AS date FROM daily_plans
    WHERE owner_id = ? AND local_date <= ? AND (
      (commitment IS NOT NULL AND commitment_target IS NOT NULL AND EXISTS (
        SELECT 1 FROM tasks AS goal
        WHERE goal.id = daily_plans.commitment AND goal.plan_id = daily_plans.id AND goal.deleted = 0
          AND goal.completed_quantity >= daily_plans.commitment_target
      ))
      OR (commitment IS NULL AND EXISTS (
        SELECT 1 FROM tasks AS completed
        WHERE completed.plan_id = daily_plans.id AND completed.deleted = 0 AND completed.optional = 0
          AND completed.completed_quantity >= completed.target_quantity
      ))
    )
    ORDER BY local_date DESC
  `).all(ownerId, today) as { date: string }[]
  let expected = dates[0]?.date === today ? today : shiftDate(today, -1)
  let currentStreak = 0
  for (const { date } of dates) {
    if (date !== expected) break
    currentStreak += 1
    expected = shiftDate(expected, -1)
  }
  let longestStreak = 0
  let run = 0
  let previous: string | undefined
  for (const { date } of dates) {
    run = previous && date === shiftDate(previous, -1) ? run + 1 : 1
    longestStreak = Math.max(longestStreak, run)
    previous = date
  }

  const rows = db.prepare(`
    SELECT local_date AS date, tasks.id, tasks.title, target_quantity AS targetQuantity,
      completed_quantity AS completedQuantity, tasks.optional, next_step AS nextStep,
      commitment, commitment_target AS commitmentTarget
    FROM daily_plans JOIN tasks ON tasks.plan_id = daily_plans.id
    WHERE owner_id = ? AND local_date BETWEEN ? AND ? AND tasks.deleted = 0
    ORDER BY local_date, tasks.position
  `).all(ownerId, start, end) as unknown as (Omit<Outcome, 'optional'> & {
    date: string; optional: number; commitment: string | null; commitmentTarget: number | null
  })[]

  const days: ProgressDay[] = Array.from({ length }, (_, index) => ({
    date: shiftDate(start, index), outcomes: [], completed: 0, goal: null, goalMet: false,
  }))
  const byDate = new Map(days.map(day => [day.date, day]))
  for (const { date, commitment, commitmentTarget, optional, ...task } of rows) {
    const day = byDate.get(date)!
    day.outcomes.push({ ...task, optional: Boolean(optional) })
    if (task.completedQuantity >= task.targetQuantity) day.completed += 1
    if (task.id === commitment && commitmentTarget !== null) {
      day.goal = { title: task.title, target: commitmentTarget, amount: task.completedQuantity }
      day.goalMet = task.completedQuantity >= commitmentTarget
    }
  }

  const hasEarlier = db.prepare(`
    SELECT 1 FROM daily_plans JOIN tasks ON tasks.plan_id = daily_plans.id
    WHERE owner_id = ? AND local_date < ? AND tasks.deleted = 0 LIMIT 1
  `).get(ownerId, start)
  return {
    today, end, days, currentStreak, longestStreak, hasEarlier: Boolean(hasEarlier),
    goalsMet: days.filter(day => day.goalMet).length,
    completedTasks: days.reduce((total, day) => total + day.completed, 0),
  }
}
