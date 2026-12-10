import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, Clock3, LogOut, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import type { DailyPlan, Task } from '../shared/plan.ts'
import './mobile.css'

type TaskFields = { title: string; estimatedMinutes: number | null; targetQuantity: number; nextStep: string | null; optional: boolean }

function MobilePlanner() {
  const [plan, setPlan] = useState<DailyPlan>()
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [signedOut, setSignedOut] = useState(false)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<Task>()
  const [adding, setAdding] = useState(false)
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('')
  const [optional, setOptional] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await fetch('/api/today', { cache: 'no-store' })
      if (response.status === 401) { setSignedOut(true); setPlan(undefined); return }
      if (!response.ok) throw new Error('Could not load today. Check the connection and retry.')
      setPlan(await response.json() as DailyPlan)
      setSignedOut(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not reach the laptop.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  const tasks = plan?.tasks ?? []
  const completed = tasks.filter(task => task.status === 'done').length
  const estimate = useMemo(() => tasks.reduce((total, task) => total + (task.estimatedMinutes ?? 0), 0), [tasks])

  async function post(path: string, body: object) {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const result = await response.json().catch(() => null) as { error?: string } | DailyPlan | null
      if (!response.ok) {
        if (response.status === 401) setSignedOut(true)
        throw new Error(result && 'error' in result ? result.error ?? 'That change could not be saved.' : 'That change could not be saved.')
      }
      if (result && 'tasks' in result) setPlan(result)
      return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'That change could not be saved.')
      return false
    } finally { setBusy(false) }
  }

  async function signIn(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const response = await fetch('/api/session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
      })
      if (!response.ok) throw new Error(response.status === 429 ? 'Too many attempts. Wait a minute and try again.' : 'That password did not match.')
      setPassword(''); await load()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Sign in failed.') }
    finally { setBusy(false) }
  }

  function openEditor(task?: Task) {
    setEditor(task)
    setTitle(task?.title ?? '')
    setMinutes(task?.estimatedMinutes == null ? '' : String(task.estimatedMinutes))
    setOptional(task?.optional ?? false)
    setAdding(true)
  }

  async function saveTask(event: FormEvent) {
    event.preventDefault()
    if (!plan) return
    const details: TaskFields = {
      title: title.trim(), estimatedMinutes: minutes.trim() ? Number(minutes) : null,
      targetQuantity: editor?.targetQuantity ?? 1, nextStep: editor?.nextStep ?? null, optional,
    }
    const success = editor
      ? await post('today/change', { action: 'details', id: editor.id, revision: editor.revision, details })
      : await post('today/tasks', { ...details, planId: plan.id, taskId: crypto.randomUUID() })
    if (success) setAdding(false)
  }

  async function toggle(task: Task) {
    if (!plan) return
    await post('today/change', { action: 'progress', id: task.id, revision: task.revision,
      amount: task.status === 'done' ? 0 : task.targetQuantity })
  }

  async function remove(task: Task) {
    if (!plan || !window.confirm(`Delete “${task.title}”?`)) return
    await post('today/change', { action: 'delete', id: task.id, revision: task.revision })
  }

  async function signOut() {
    await fetch('/api/sign-out', { method: 'POST' }).catch(() => undefined)
    setSignedOut(true); setPlan(undefined)
  }

  const date = plan?.localDate
    ? new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(plan.localDate))
    : ''

  if (loading) return <div className="mobile-loading" aria-label="Loading"><span /></div>
  if (signedOut) return <main className="mobile-auth">
    <div className="mobile-mark">M</div><p className="mobile-eyebrow">YOUR PRIVATE PLANNER</p><h1>Welcome back.</h1>
    <p className="mobile-subtitle">Sign in to see today’s plan from your laptop.</p>
    {error && <p className="mobile-error" role="alert">{error}</p>}
    <form onSubmit={event => void signIn(event)} className="mobile-auth-form">
      <label htmlFor="owner-password">Owner password</label>
      <input id="owner-password" type="password" autoComplete="current-password" value={password}
        onChange={event => setPassword(event.target.value)} required />
      <button className="mobile-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>

  return <main className="mobile-shell">
    <header className="mobile-header">
      <div className="mobile-brand"><div className="mobile-mark">M</div><span>Momentum</span></div>
      <button className="mobile-icon-button" type="button" onClick={() => void signOut()} aria-label="Sign out"><LogOut size={18} /></button>
    </header>
    <section className="mobile-intro">
      <p className="mobile-eyebrow">YOUR DAY, IN FOCUS</p>
      <h1>Today</h1><p className="mobile-date">{date}</p>
    </section>
    {error && <div className="mobile-error-banner" role="alert"><span>{error}</span><button onClick={() => void load()} aria-label="Retry"><RefreshCw size={16} /></button></div>}
    <section className="mobile-overview" aria-label="Daily progress">
      <div className="mobile-progress-ring" style={{ '--progress': `${tasks.length ? completed / tasks.length * 100 : 0}%` } as CSSProperties}>
        <span>{tasks.length ? Math.round(completed / tasks.length * 100) : 0}<small>%</small></span>
      </div>
      <div className="mobile-overview-copy"><strong>{completed} of {tasks.length} complete</strong><span>{estimate} minutes planned</span></div>
      <span className="mobile-overview-count">{completed}/{tasks.length}</span>
    </section>
    <div className="mobile-list-heading"><div><h2>Your tasks</h2><p>A little progress adds up.</p></div>
      <button className="mobile-add-compact" type="button" onClick={() => openEditor()} aria-label="Add task"><Plus size={19} /></button>
    </div>
    {tasks.length === 0 ? <section className="mobile-empty">
      <div className="mobile-empty-icon"><Check size={23} /></div><h3>Start with one thing</h3>
      <p>Add a task to make today feel more intentional.</p><button className="mobile-primary" onClick={() => openEditor()}><Plus size={18} /> Add your first task</button>
    </section> : <ul className="mobile-task-list">
      {tasks.map((task, index) => <li key={task.id} className={`mobile-task${task.status === 'done' ? ' is-done' : ''}`} style={{ animationDelay: `${Math.min(index * 45, 220)}ms` }}>
        <button className={`mobile-check${task.status === 'done' ? ' checked' : ''}`} type="button" aria-label={task.status === 'done' ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
          disabled={busy} onClick={() => void toggle(task)}>{task.status === 'done' && <Check size={17} />}</button>
        <button className="mobile-task-main" type="button" disabled={busy} onClick={() => openEditor(task)}>
          <span className="mobile-task-title">{task.title}</span>
          <span className="mobile-task-meta">{task.estimatedMinutes !== null && <span><Clock3 size={13} /> {task.estimatedMinutes} min</span>}{task.optional && <span className="mobile-optional">Optional</span>}</span>
        </button>
        <button className="mobile-icon-button mobile-delete" type="button" disabled={busy} aria-label={`Delete ${task.title}`} onClick={() => void remove(task)}><Trash2 size={17} /></button>
      </li>)}
    </ul>}
    {tasks.length > 0 && <button className="mobile-add-button" type="button" disabled={busy} onClick={() => openEditor()}><Plus size={19} /> Add task</button>}
    <footer className="mobile-footer">Your focus, saved on your laptop</footer>
    {adding && <div className="mobile-sheet-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setAdding(false) }}>
      <section className="mobile-sheet" role="dialog" aria-modal="true" aria-labelledby="mobile-editor-title">
        <div className="mobile-sheet-handle" />
        <header className="mobile-sheet-heading"><button type="button" className="mobile-sheet-close" onClick={() => setAdding(false)} aria-label="Close"><X size={21} /></button>
          <h2 id="mobile-editor-title">{editor ? 'Edit task' : 'New task'}</h2><span /></header>
        <form onSubmit={event => void saveTask(event)} className="mobile-task-form">
          <label htmlFor="task-title">Task</label><input autoFocus id="task-title" maxLength={160} value={title} onChange={event => setTitle(event.target.value)} placeholder="What do you want to do?" required />
          <label htmlFor="task-minutes">Time estimate <span>Optional</span></label><div className="mobile-input-suffix"><input id="task-minutes" type="number" inputMode="numeric" min="1" max="1440" value={minutes} onChange={event => setMinutes(event.target.value)} placeholder="Add minutes" /><span>min</span></div>
          <label className="mobile-switch-row"><span><strong>Optional task</strong><small>Keep this flexible in today’s plan</small></span><input type="checkbox" checked={optional} onChange={event => setOptional(event.target.checked)} /></label>
          {error && <p className="mobile-error" role="alert">{error}</p>}
          <div className="mobile-form-actions"><button type="button" className="mobile-secondary" onClick={() => setAdding(false)}>Cancel</button><button type="submit" className="mobile-primary" disabled={busy || !title.trim()}>{busy ? 'Saving…' : editor ? 'Save changes' : 'Add task'}</button></div>
        </form>
      </section>
    </div>}
  </main>
}

createRoot(document.getElementById('root')!).render(<MobilePlanner />)
