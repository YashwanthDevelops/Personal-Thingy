import { StrictMode, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import type { DailyPlan } from '../shared/plan.ts'
import { LogOut } from 'lucide-react'
import { Today } from './today.tsx'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import './styles.css'

async function request(path: string, body?: object) {
  const response = await fetch(`/api/${path}`, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new ApiError(details?.error ?? 'Couldn’t reach the planner. Try again.', response.status, details?.plan)
  }
  return response
}

class ApiError extends Error {
  status: number
  plan?: DailyPlan

  constructor(message: string, status: number, plan?: DailyPlan) {
    super(message)
    this.status = status
    this.plan = plan
  }
}

function formatError(error: unknown) {
  return error instanceof ApiError ? error.message : 'Couldn’t reach the planner. Try again.'
}

function App() {
  const [plan, setPlan] = useState<DailyPlan | null>()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const activeRequest = useRef(false)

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
    })
  }

  function save(path: string, body: object) {
    return run(async () => {
      const response = await request(path, { ...body, planId: plan?.id })
      setPlan(await response.json() as DailyPlan)
    })
  }

  return (
    <>
      <header className="topbar">
        <span className="brand"><span className="brand-mark" aria-hidden="true">✓</span> Personal Thingy</span>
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
            <p>Open a terminal in the Personal-Thingy folder. Run <code>npm run setup</code> to create your account, or <code>npm run reset-password</code> to replace a lost password. Paste the printed password above.</p>
          </details>
        </main>
      ) : (
        <Today plan={plan} busy={busy} error={error} clearError={() => setError('')} save={save} />
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
