import { StrictMode, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { taskTitleLimit } from '../shared/plan.ts'
import type { DailyPlan } from '../shared/plan.ts'
import './styles.css'

async function request(path: string, body?: object) {
  const response = await fetch(`/api/${path}`, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new ApiError(details?.error ?? 'Couldn’t reach the planner. Try again.', response.status)
  }
  return response
}

class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function formatError(error: unknown) {
  return error instanceof ApiError ? error.message : 'Couldn’t reach the planner. Try again.'
}

function App() {
  const [plan, setPlan] = useState<DailyPlan | null>()
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pendingTask = useRef<{ title: string; id: string } | null>(null)

  async function loadToday() {
    try {
      const response = await request('today')
      setPlan(await response.json() as DailyPlan)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setPlan(null)
        return
      }
      throw error
    }
  }

  async function refresh() {
    setError('')
    await loadToday().catch(error => setError(formatError(error)))
  }

  useEffect(() => { void refresh() }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (error) {
      if (plan && error instanceof ApiError && error.status === 401) setPlan(null)
      setError(formatError(error))
    } finally {
      setBusy(false)
    }
  }

  function signIn(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await request('session', { password })
      setPassword('')
      await loadToday()
    })
  }

  function signOut() {
    void run(async () => {
      await request('sign-out', {})
      setPlan(null)
      setTitle('')
      pendingTask.current = null
    })
  }

  function addTask(event: FormEvent) {
    event.preventDefault()
    if (!plan || !title.trim()) return
    const taskTitle = title.trim()
    if (pendingTask.current?.title !== taskTitle) {
      pendingTask.current = { title: taskTitle, id: crypto.randomUUID() }
    }
    const taskId = pendingTask.current.id
    void run(async () => {
      try {
        const response = await request('today/tasks', { title: taskTitle, taskId, planId: plan.id })
        setPlan(await response.json() as DailyPlan)
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) await loadToday()
        throw error
      }
      pendingTask.current = null
      setTitle('')
      setNotice('Task added.')
    })
  }

  return (
    <>
      <header className="topbar">
        <span className="brand"><span className="brand-mark" aria-hidden="true">✓</span> Personal Thingy</span>
        {plan && <button className="secondary" type="button" disabled={busy} onClick={signOut}>Sign out</button>}
      </header>
      {plan === undefined ? (
        <main className="page">
          {error ? <><p role="alert">{error}</p><button onClick={() => void refresh()}>Retry</button></> : <p role="status">Opening your planner…</p>}
        </main>
      ) : plan === null ? (
        <main className="sign-in">
          <h1>Sign in</h1>
          <form className="surface login-form" onSubmit={signIn}>
            <label htmlFor="password">Owner password</label>
            <input id="password" type="password" autoComplete="current-password" required
              value={password} disabled={busy} onChange={event => setPassword(event.target.value)} />
            {error && <p className="error" role="alert">{error}</p>}
            <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
        </main>
      ) : (
        <main className="page">
          <h1>Today</h1>
          <time dateTime={plan.localDate} className="date">
            {new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(plan.localDate))}
          </time>
          <section className="task-section" aria-labelledby="tasks-heading">
            <div className="section-heading">
              <h2 id="tasks-heading">Tasks</h2>
              <span className="count">{plan.tasks.length} {plan.tasks.length === 1 ? 'task' : 'tasks'}</span>
            </div>
            <div className="surface">
              {plan.tasks.length ? (
                <ol className="tasks">
                  {plan.tasks.map(task => <li key={task.id}>{task.title}</li>)}
                </ol>
              ) : <p className="empty">Your plan is empty. Add a task to get started.</p>}
              <form className="task-form" onSubmit={addTask}>
                <label htmlFor="task-title">Task name</label>
                <div className="form-row">
                  <input id="task-title" required maxLength={taskTitleLimit} value={title}
                    readOnly={busy} onChange={event => setTitle(event.target.value)} />
                  <button disabled={busy || !title.trim()}>Add task</button>
                </div>
              </form>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <p className="notice" role="status">{notice}</p>
          </section>
        </main>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
