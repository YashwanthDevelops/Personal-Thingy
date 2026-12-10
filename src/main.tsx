import { StrictMode, Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { DailyPlan } from '../shared/plan.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
import { ChevronRight, Flame, LogOut, Repeat2, Sparkles } from 'lucide-react'
import { Today } from './today.tsx'
import { ApiError, formatError, request } from './api.ts'
import { Progress, useProgress } from './progress.tsx'
import { Routines } from './routines.tsx'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassTabs } from './vendor/liquid-glass/glass-tabs.tsx'
import { Switch } from './vendor/liquid-glass/controls/Switch.tsx'
import { PlannerInput } from './planner-input.tsx'
import './styles.css'

const Board = lazy(() => import('./board.tsx').then(module => ({ default: module.Board })))

const views = [
  { value: 'today', label: 'Today' }, { value: 'board', label: 'Board' },
  { value: 'progress', label: 'Progress' }, { value: 'settings', label: 'Settings' },
] as const
const geminiPreferenceKey = 'personal-thingy:gemini'

function readGeminiPreference() {
  try { return localStorage.getItem(geminiPreferenceKey) !== 'off' } catch { return true }
}

function App() {
  const [plan, setPlan] = useState<DailyPlan | null>()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<(typeof views)[number]['value']>('today')
  const [routinesOpen, setRoutinesOpen] = useState<'open' | 'closing'>()
  const [aiAvailable, setAiAvailable] = useState<boolean>()
  const [geminiEnabled, setGeminiEnabled] = useState(readGeminiPreference)
  const geminiActive = aiAvailable === true && geminiEnabled
  const activeRequest = useRef(false)
  const progress = useProgress(plan)
  const planId = plan?.id

  function setGeminiPreference(enabled: boolean) {
    setGeminiEnabled(enabled)
    try { localStorage.setItem(geminiPreferenceKey, enabled ? 'on' : 'off') } catch { /* Keep the preference for this session. */ }
  }

  useEffect(() => {
    if (!planId) return
    const controller = new AbortController()
    request('ai/status', undefined, controller.signal)
      .then(response => response.json() as Promise<{ enabled: boolean }>)
      .then(({ enabled }) => { if (!controller.signal.aborted) setAiAvailable(enabled) })
      .catch(() => { if (!controller.signal.aborted) setAiAvailable(false) })
    return () => controller.abort()
  }, [planId])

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

  async function run(action: () => Promise<void>, reportError: (error: unknown) => void = error => setError(formatError(error))) {
    if (activeRequest.current) return false
    activeRequest.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      return true
    } catch (error) {
      if (error instanceof ApiError && error.plan) setPlan(error.plan)
      reportError(error)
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
      setRoutinesOpen(undefined)
      setAiAvailable(undefined)
    })
  }

  function save(path: string, body: object) {
    return run(async () => {
      const response = await request(path, { ...body, planId: plan?.id })
      await showUpdatedPlan(await response.json() as DailyPlan)
    })
  }

  async function showUpdatedPlan(updated: DailyPlan) {
    if (view !== 'today' || updated.tasks.length === plan?.tasks.length || document.hidden
      || typeof document.startViewTransition !== 'function' || !CSS.supports('selector(:active-view-transition-type(task-list))')
      || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlan(updated)
      return
    }

    const transition = document.startViewTransition({
      update: () => flushSync(() => setPlan(updated)),
      types: ['task-list'],
    })
    // A skipped animation must not turn a successful save into an error.
    void transition.ready.catch(() => {})
    await transition.updateCallbackDone
  }

  async function propose(mode: 'morning' | 'recap', note: string) {
    if (!plan) return undefined
    let proposal: PlannerProposal | undefined
    const ok = await run(async () => {
      const response = await request('ai/propose', { planId: plan.id, mode, note })
      proposal = await response.json() as PlannerProposal
    }, error => { throw error })
    return ok ? proposal : undefined
  }

  async function confirmProposal(proposalId: string) {
    if (!plan) return false
    let confirmed = false
    return run(async () => {
      const response = await request('ai/confirm', { planId: plan.id, proposalId })
      const result = await response.json() as { plan: DailyPlan; replayed: boolean }
      await showUpdatedPlan(result.plan)
      confirmed = true
    }, error => { throw error }).then(ok => ok && confirmed)
  }

  return (
    <>
      <header className="topbar">
        <span className="brand">Momentum</span>
        {plan && <GlassTabs aria-label="Planner view" options={views} value={view} onValueChange={setView} size="lg"
          className="planner-tabs" highlightClassName="planner-highlight" />}
        {plan && <div className="topbar-actions">
          {progress.report && <GlassButton className="surface-control streak-button" size="lg" icon={<Flame />}
            aria-label={`View current streak of ${progress.report.currentStreak} ${progress.report.currentStreak === 1 ? 'day' : 'days'}`} iconPosition="start"
            tempo="quick" onClick={() => setView('progress')}>
            {progress.report.currentStreak}<span className="streak-unit">{progress.report.currentStreak === 1 ? ' day' : ' days'}</span>
          </GlassButton>}
          <GlassButton className="surface-control sign-out" size="lg" tempo="quick" aria-label="Sign out" disabled={busy} onClick={signOut}>
            <LogOut size={16} aria-hidden="true" /><span className="sign-out-label">Sign out</span>
          </GlassButton>
        </div>}
      </header>
      {plan === undefined ? (
        <main className="page">
          {error ? <><p className="message error" role="alert">{error}</p><GlassButton className="surface-control" onClick={() => void refresh()}>Retry</GlassButton></>
            : <p className="metadata" role="status">Opening your planner…</p>}
        </main>
      ) : plan === null ? (
        <main className="sign-in">
          <h1>Sign in</h1>
          <form className="surface login-form" onSubmit={signIn}>
            <label htmlFor="password">Owner password</label>
            <PlannerInput id="password" type="password" autoComplete="current-password" minLength={4} maxLength={128} aria-describedby={error ? 'password-error' : undefined}
              required value={password} disabled={busy} onValueChange={setPassword} />
            {error && <p className="error" id="password-error" role="alert">{error}</p>}
            <GlassButton material="tinted" size="lg" className="primary-glass" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </GlassButton>
          </form>
          <details className="sign-in-help">
            <summary className="disclosure">First time or lost your password?</summary>
            <p>For the first setup, run <code>npm run setup</code> from the project folder. On Render, use the service’s Shell tab. To replace a lost password, run <code>npm run reset-password</code> there. Save the printed password, then paste it above.</p>
          </details>
        </main>
      ) : (
        <>
          <div className="view-panel" hidden={view !== 'today'}>
            <Today key={plan.id} plan={plan} busy={busy} error={error} clearError={() => setError('')} save={save}
              aiAvailable={geminiActive}
              propose={propose} confirmProposal={confirmProposal} />
          </div>
          {view === 'progress' && <Progress plan={plan} current={progress} />}
          {view === 'board' && <Suspense fallback={<main className="page board-page view-panel"><p className="metadata" role="status">Opening your board tools…</p></main>}><Board /></Suspense>}
          {view === 'settings' && <main className="page settings-page view-panel">
            <header className="day-heading"><h1>Settings</h1></header>
            <div className="settings-list planner-panel">
              <section aria-labelledby="settings-routines">
                <span className="settings-icon" aria-hidden="true"><Repeat2 /></span>
                <div className="settings-copy"><h2 id="settings-routines">Routines</h2><p className="metadata">Choose the tasks that repeat on Today.</p></div>
                <GlassButton size="lg" className="surface-control" tempo="quick"
                  disabled={busy} onClick={() => setRoutinesOpen('open')}>Manage routines <ChevronRight size={14} /></GlassButton>
              </section>
              <section aria-labelledby="settings-gemini">
                <span className="settings-icon" aria-hidden="true"><Sparkles /></span>
                <div className="settings-copy"><h2 id="settings-gemini">Gemini</h2><p className="metadata">Creates task and recap suggestions for you to review.</p>
                  {aiAvailable === false && <p className="metadata settings-note">Gemini is unavailable on this server.</p>}
                </div>
                <div className="gemini-toggle">
                  <span className="metadata" role="status">{aiAvailable === undefined ? 'Checking…' : geminiActive ? 'On' : 'Off'}</span>
                  <Switch label="Use Gemini on this browser" size="md" theme="light" checked={geminiActive}
                    color="#0755E4" disabled={!aiAvailable || busy} onChange={setGeminiPreference} />
                </div>
              </section>
            </div>
          </main>}
          {routinesOpen && <Routines open={routinesOpen === 'open'} requestClose={() => setRoutinesOpen('closing')}
            closed={() => setRoutinesOpen(undefined)} updatePlan={setPlan} />}
        </>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
