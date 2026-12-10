import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { DailyPlan } from '../shared/plan.ts'
import { openStore } from '../server/store.ts'

test('routine defaults, Instagram steps, goals, and history survive a mixed week', t => {
  const owner = { id: 'owner', timeZone: 'Asia/Kolkata' }
  const store = openStore(':memory:')
  t.after(() => store.close())
  store.createOwner(owner.timeZone)
  const at = (day: number) => new Date(Date.UTC(2026, 11, day, 6))
  const today = (day: number) => store.today(owner, at(day))
  const find = (plan: DailyPlan, title: string) => {
    const task = plan.tasks.find(item => item.title === title)
    assert(task, title)
    return task
  }
  const log = (plan: DailyPlan, title: string, amount: number) => {
    const { id, revision } = find(plan, title)
    assert.equal(store.changePlan(plan.id, { action: 'progress', id, revision, amount }), undefined)
  }
  const goal = (plan: DailyPlan) => {
    assert.equal(store.changePlan(plan.id, { action: 'commitment', id: find(plan, 'LeetCode').id }), undefined)
  }

  const first = today(2)
  const originalId = randomUUID()
  store.addTask(first.id, originalId, {
    title: 'LeetCode', estimatedMinutes: 45, targetQuantity: 2, optional: false, nextStep: 'Review the array solution',
  })
  store.seedRoutines(owner.id)
  store.seedRoutines(owner.id)
  const day2 = today(2)
  assert.equal(day2.tasks.length, 9)
  assert.equal(find(day2, 'LeetCode').id, originalId)
  assert.equal(find(day2, 'LeetCode').estimatedMinutes, 45)
  assert.notEqual(find(day2, 'Post on X').id, find(day2, 'Post on LinkedIn').id)
  find(day2, 'Open-source project')
  find(day2, 'Personal project')
  find(day2, 'Record Instagram')
  goal(day2)
  log(day2, 'LeetCode', 1)
  const research = find(day2, 'Research paper')
  assert.equal(research.optional, true)
  assert.notEqual(store.changePlan(day2.id, { action: 'commitment', id: research.id }), undefined)
  log(day2, 'Research paper', 1)

  const day4 = today(4)
  find(day4, 'Record Instagram')
  goal(day4)
  log(day4, 'LeetCode', 2)
  log(day4, 'Record Instagram', 1)
  assert.equal(today(4).tasks.some(task => task.title === 'Edit Instagram'), false)
  const day5 = today(5)
  find(day5, 'Edit Instagram')
  const day6 = today(6)
  find(day6, 'Edit Instagram')
  goal(day6)
  log(day6, 'Edit Instagram', 1)
  log(day6, 'LeetCode', 2)

  const leetCode = store.listRoutines(owner.id).find(routine => routine.title === 'LeetCode')
  assert(leetCode)
  assert.equal(store.saveRoutine(owner.id, { ...leetCode, targetQuantity: 3 }), undefined)
  assert.equal(find(today(6), 'LeetCode').targetQuantity, 2)
  const day7 = today(7)
  find(day7, 'Record Instagram')
  assert.equal(find(day7, 'LeetCode').targetQuantity, 3)
  goal(day7)
  log(day7, 'LeetCode', 3)
  const day8 = today(8)
  goal(day8)
  log(day8, 'LeetCode', 2)

  const week = store.progress(owner, undefined, at(8))
  assert.equal(week.days.length, 7)
  assert.equal(week.goalsMet, 3)
  assert.equal(week.currentStreak, 2)
  assert.equal(week.completedTasks, 6)
  assert.deepEqual(week.days[0].goal, { title: 'LeetCode', target: 2, amount: 1 })
  assert.deepEqual(week.days[1].outcomes, [])
  assert.deepEqual(week.days.at(-1)?.goal, { title: 'LeetCode', target: 3, amount: 2 })
  assert.equal(store.progress(owner, '2026-12-01', at(8)).completedTasks, 0)
  assert.equal(store.progress(owner, undefined, at(9)).currentStreak, 0)
})

test('streaks count one completed required task until a daily goal is selected', t => {
  const owner = { id: 'owner', timeZone: 'Asia/Kolkata' }
  const store = openStore(':memory:')
  t.after(() => store.close())
  store.createOwner(owner.timeZone)
  const at = (day: number) => new Date(Date.UTC(2026, 11, day, 6))
  const add = (planId: string, title: string, targetQuantity = 1) => {
    const id = randomUUID()
    assert.equal(store.addTask(planId, id, {
      title, estimatedMinutes: null, targetQuantity, optional: false, nextStep: null,
    }), true)
    return id
  }
  const complete = (planId: string, id: string, amount: number) => {
    assert.equal(store.changePlan(planId, { action: 'progress', id, revision: 1, amount }), undefined)
  }

  const day7 = store.today(owner, at(7))
  complete(day7.id, add(day7.id, 'Study'), 1)
  const day8 = store.today(owner, at(8))
  const goal = add(day8.id, 'LeetCode', 2)
  const other = add(day8.id, 'Placement prep')
  assert.equal(store.changePlan(day8.id, { action: 'commitment', id: goal }), undefined)
  complete(day8.id, goal, 1)
  complete(day8.id, other, 1)

  const report = store.progress(owner, undefined, at(8))
  assert.equal(report.currentStreak, 1)
  assert.equal(report.longestStreak, 1)
})

test('routine scheduling respects weekdays, pause, and a deleted occurrence', t => {
  const owner = { id: 'owner', timeZone: 'Asia/Kolkata' }
  const store = openStore(':memory:')
  t.after(() => store.close())
  store.createOwner(owner.timeZone)
  const routine = { id: randomUUID(), title: 'Mock interview', schedule: 'weekdays', kind: 'task',
    enabled: true, optional: false, estimatedMinutes: 25, targetQuantity: 1 } as const
  assert.equal(store.saveRoutine(owner.id, routine), undefined)
  const plan = (date: string) => store.today(owner, new Date(`${date}T08:00:00Z`))
  assert.deepEqual(plan('2026-12-05').tasks, [])
  const monday = plan('2026-12-07')
  const task = monday.tasks[0]
  assert(task)
  assert.equal(store.changePlan(monday.id, { action: 'delete', id: task.id, revision: task.revision }), undefined)
  assert.deepEqual(plan('2026-12-07').tasks, [])
  assert.equal(store.saveRoutine(owner.id, { ...routine, enabled: false }), undefined)
  assert.deepEqual(plan('2026-12-08').tasks, [])
})
