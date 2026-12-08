import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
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

  async function signIn() {
    const response = await post('session', { password })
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
})

test('the local day rolls over at midnight in the planning time zone', () => {
  assert.equal(localDate('Asia/Kolkata', new Date('2026-12-09T18:29:59Z')), '2026-12-09')
  assert.equal(localDate('Asia/Kolkata', new Date('2026-12-09T18:30:00Z')), '2026-12-10')
})
