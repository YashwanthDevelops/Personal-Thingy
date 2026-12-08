import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createApp } from '../server/app.ts'
import { localDate, openStore } from '../server/store.ts'
import type { DailyPlan } from '../shared/plan.ts'

test('a private plan survives refresh, sign-out, and a database reopen', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'personal-thingy-'))
  const file = join(directory, 'test.sqlite')
  const store = openStore(file)
  const server = createApp(store).listen(0, '127.0.0.1')
  t.after(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    store.close()
    await rm(file)
    await rmdir(directory)
  })
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${address.port}`
  const password = store.createOwner('Asia/Kolkata')
  assert(password)
  assert.equal(store.createOwner('Asia/Kolkata'), null)

  function getToday(cookie = '') {
    return fetch(`${origin}/api/today`, { headers: { cookie } })
  }

  function post(path: string, body: object, cookie = '') {
    return fetch(`${origin}/api/${path}`, {
      method: 'POST',
      headers: { origin, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  async function signIn(ownerPassword = password) {
    const response = await post('session', { password: ownerPassword })
    assert.equal(response.status, 204)
    const cookie = response.headers.get('set-cookie')
    assert(cookie?.includes('HttpOnly'))
    return cookie!.split(';')[0]
  }

  assert.equal((await getToday()).status, 401)
  assert.equal((await post('today/tasks', { title: 'Practice aptitude' })).status, 401)
  assert.equal((await post('session', { password: 'incorrect' })).status, 401)
  const cookie = await signIn()
  const first = await getToday(cookie)
  assert.equal(first.status, 200)
  const day = await first.json() as DailyPlan
  assert.deepEqual(day.tasks, [])

  const taskId = randomUUID()
  const input = { planId: day.id, taskId, title: 'Practice aptitude' }
  assert.equal((await post('today/tasks', { ...input, planId: randomUUID() }, cookie)).status, 409)
  assert.equal((await post('today/tasks', input, cookie)).status, 201)
  assert.equal((await post('today/tasks', input, cookie)).status, 201)

  const refresh = await (await getToday(cookie)).json() as DailyPlan
  assert.equal(refresh.id, day.id)
  assert.deepEqual(refresh.tasks.map(task => [task.id, task.title]), [[taskId, input.title]])

  assert.equal((await post('sign-out', {}, cookie)).status, 204)
  assert.equal((await getToday(cookie)).status, 401)
  assert.equal((await post('today/tasks', input, cookie)).status, 401)
  assert.deepEqual(await (await getToday(await signIn())).json(), refresh)

  const reopened = openStore(file)
  try {
    const saved = reopened.today({ id: 'owner', timeZone: 'Asia/Kolkata' })
    assert.deepEqual({ ...saved, tasks: saved.tasks.map(task => ({ ...task })) }, refresh)
  } finally {
    reopened.close()
  }

  await t.test('manual operations preserve independent edits and recover a deleted task', async () => {
    const session = await signIn()
    async function change(body: object, status = 200) {
      const result = await post('today/change', { ...body, planId: day.id }, session)
      assert.equal(result.status, status)
      const output = await result.json()
      return (status === 200 ? output : output.plan) as DailyPlan
    }

    const secondId = randomUUID()
    const second = { planId: day.id, taskId: secondId, title: 'LeetCode', estimatedMinutes: 50, targetQuantity: 2, optional: true, nextStep: 'Resume the array problem' }
    assert.equal((await post('today/tasks', second, session)).status, 201)
    const edited = await change({ action: 'details', id: taskId, revision: 1, details: {
      title: input.title, estimatedMinutes: 50, targetQuantity: 1, optional: false, nextStep: null,
    } })
    assert.equal(edited.tasks[0].estimatedMinutes, 50)
    const budget = await change({ action: 'availability', minutes: 90 })
    assert.equal(budget.availableMinutes, 90)
    const progress = { action: 'progress', id: secondId, revision: 1, amount: 1 }
    await change(progress)
    await change(progress)
    const moved = await change({ action: 'move', id: secondId, neighborId: taskId, direction: 'up' })
    assert.deepEqual(moved.tasks.map(task => [task.id, task.completedQuantity]), [[secondId, 1], [taskId, 0]])
    assert.equal(moved.tasks[0].nextStep, second.nextStep)
    assert.equal(moved.tasks[0].optional, true)
    const stale = await change({ ...progress, amount: 2 }, 409)
    assert.equal(stale.tasks[0].completedQuantity, 1)
    const deleted = await change({ action: 'delete', id: secondId, revision: 2 })
    assert.equal(deleted.tasks.length, 1)
    const restored = await change({ action: 'restore', id: secondId, revision: 3 })
    assert.equal(restored.tasks[0].id, secondId)
    assert.equal(restored.tasks[0].completedQuantity, 1)
    await change({ action: 'accept', accepted: true })
    assert.equal((await (await getToday(session)).json()).accepted, true)
  })

  await t.test('password reset revokes sessions and preserves the plan', async () => {
    const oldSession = await signIn()
    const before = await (await getToday(oldSession)).json()
    const replacement = store.resetOwnerPassword()
    assert(replacement)
    assert.notEqual(replacement, password)
    assert.equal((await getToday(oldSession)).status, 401)
    assert.equal((await post('session', { password })).status, 401)
    assert.deepEqual(await (await getToday(await signIn(replacement))).json(), before)
  })
})

test('the local day rolls over at midnight in the planning time zone', () => {
  assert.equal(localDate('Asia/Kolkata', new Date('2026-12-09T18:29:59Z')), '2026-12-09')
  assert.equal(localDate('Asia/Kolkata', new Date('2026-12-09T18:30:00Z')), '2026-12-10')
})

test('a Phase 1 database keeps its saved task during migration', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'personal-thingy-migration-'))
  const file = join(directory, 'test.sqlite')
  const owner = { id: 'owner', timeZone: 'Asia/Kolkata' }
  const now = new Date('2026-12-09T09:00:00Z')
  const id = randomUUID()
  try {
    const seed = openStore(file)
    seed.createOwner(owner.timeZone)
    const original = seed.today(owner, now)
    seed.addTask(original.id, id, {
      title: 'Existing task', estimatedMinutes: null, targetQuantity: 1, nextStep: null, optional: false,
    })
    seed.close()
    const legacy = new DatabaseSync(file)
    legacy.exec(`
      DROP INDEX task_per_routine;
      ALTER TABLE tasks DROP COLUMN routine_step;
      ALTER TABLE tasks DROP COLUMN routine_id;
      ALTER TABLE daily_plans DROP COLUMN commitment_target;
      DROP TABLE routines;
      ALTER TABLE daily_plans DROP COLUMN accepted;
      ALTER TABLE tasks DROP COLUMN optional;
      ALTER TABLE tasks DROP COLUMN deleted;
      PRAGMA user_version = 0;
    `)
    legacy.close()
    const migrated = openStore(file)
    try {
      const plan = migrated.today(owner, now)
      assert.equal(plan.id, original.id)
      assert.equal(plan.accepted, false)
      assert.equal(plan.tasks[0].id, id)
      assert.equal(plan.tasks[0].optional, false)
    } finally {
      migrated.close()
    }
  } finally {
    await rm(file, { force: true })
    await rmdir(directory)
  }
})
