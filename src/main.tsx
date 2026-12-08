import { StrictMode, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import type { DailyPlan } from '../shared/plan.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
import { LogOut } from 'lucide-react'
import { Today } from './today.tsx'
import { ApiError, formatError, request } from './api.ts'
import { Progress, useWeeklyProgress, WeeklySnapshot } from './progress.tsx'
import { Routines } from './routines.tsx'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassTabs } from './vendor/liquid-glass/glass-tabs.tsx'
import './styles.css'

const views = [{ value: 'today', label: 'Today' }, { value: 'progress', label: 'Progress' }] as const

function App() {
  const [plan, setPlan] = useState<DailyPlan | null>()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<'today' | 'progress'>('today')
  const [routinesOpen, setRoutinesOpen] = useState(false)
  const activeRequest = useRef(false)
  const weeklyProgress = useWeeklyProgress(plan)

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
    if (activeRequest.current) return false
    activeRequest.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      return true
    } catch (error) {
      if (error instanceof ApiError && error.plan) setPlan(error.plan)
      setError(formatError(error))
      return false
    } finally {
      activeRequest.current = false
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
      setView('today')
      setRoutinesOpen(false)
    })
  }

  function save(path: string, body: object) {
    return run(async () => {
      const response = await request(path, { ...body, planId: plan?.id })
      setPlan(await response.json() as DailyPlan)
    })
  }

  async function propose(mode: 'morning' | 'recap', note: string) {
    if (!plan) return undefined
    let proposal: PlannerProposal | undefined
    const ok = await run(async () => {
      const response = await request('ai/propose', { planId: plan.id, mode, note })
      proposal = await response.json() as PlannerProposal
    })
    return ok ? proposal : undefined
  }

  async function confirmProposal(proposalId: string) {
    if (!plan) return false
    let confirmed = false
    return run(async () => {
      const response = await request('ai/confirm', { planId: plan.id, proposalId })
      const result = await response.json() as { plan: DailyPlan; replayed: boolean }
      setPlan(result.plan)
      confirmed = true
    }).then(ok => ok && confirmed)
  }

  return (
    <>
      <header className="topbar">
        <span className="brand"><span className="brand-mark" aria-hidden="true">✓</span> Personal Thingy</span>
        {plan && <GlassTabs aria-label="Planner view" options={views} value={view} onValueChange={setView}
          className="planner-tabs" highlightClassName="planner-highlight" />}
        {plan && <GlassButton className="surface-control" icon={<LogOut />} iconPosition="start"
          tempo="quick" disabled={busy} onClick={signOut}>Sign out</GlassButton>}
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
            <p id="password-help" className="metadata">Use the password printed when you ran <code>npm run setup</code>.</p>
            <input id="password" type="password" autoComplete="current-password" aria-describedby="password-help" required
              value={password} disabled={busy} onChange={event => setPassword(event.target.value)} />
            {error && <p className="error" role="alert">{error}</p>}
            <GlassButton material="tinted" className="primary-glass" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </GlassButton>
          </form>
          <details className="sign-in-help" open={Boolean(error) || undefined}>
            <summary>First time or lost your password?</summary>
            <p>For the first setup, run <code>npm run setup</code> from the project folder. On Render, use the service’s Shell tab. To replace a lost password, run <code>npm run reset-password</code> there. Save the printed password, then paste it above.</p>
          </details>
        </main>
      ) : (
        <>
          <div hidden={view !== 'today'}>
            <Today plan={plan} busy={busy} error={error} clearError={() => setError('')} save={save}
              openRoutines={() => setRoutinesOpen(true)}
              snapshot={<WeeklySnapshot report={weeklyProgress} open={() => setView('progress')} />}
              propose={propose} confirmProposal={confirmProposal} />
          </div>
          {view === 'progress' && <Progress plan={plan} current={weeklyProgress} />}
          {routinesOpen && <Routines close={() => setRoutinesOpen(false)} updatePlan={setPlan} />}
        </>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
