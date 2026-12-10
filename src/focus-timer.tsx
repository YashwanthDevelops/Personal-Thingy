import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, Bell, Clock3, Pause, Play, RotateCcw } from 'lucide-react'
import type { Task } from '../shared/plan.ts'
import { Switch } from './vendor/liquid-glass/controls/Switch.tsx'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { PlannerInput } from './planner-input.tsx'
import { GlassSelect } from './vendor/liquid-glass/glass-select.tsx'
import { useFocusSession } from './use-focus-session.ts'

const defaultMinutes = 25

function timeLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function FocusTimer({ tasks, next, shortcut }: { tasks: Task[]; next?: Task; shortcut: HTMLDivElement | null }) {
  const [duration, setDuration] = useState(String(defaultMinutes))
  const [selected, setSelected] = useState('')
  const { session, syncError, saveSession } = useFocusSession(true)
  const [now, setNow] = useState(Date.now())
  const [notify, setNotify] = useState(false)
  const [permissionMessage, setPermissionMessage] = useState('')
  const [asking, setAsking] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const task = tasks.find(item => item.id === selected) ?? next
  const deadline = session?.deadline
  const minutes = Number(duration)
  const validDuration = Number.isInteger(minutes) && minutes >= 1 && minutes <= 180
  const remainingMs = session
    ? deadline ? Math.max(0, Math.min(session.totalMs, deadline - now)) : session.remainingMs
    : (validDuration ? minutes : defaultMinutes) * 60_000
  const seconds = Math.ceil(remainingMs / 1000)
  const elapsed = session ? 1 - remainingMs / session.totalMs : 0
  const done = Boolean(session) && remainingMs === 0
  const status = done ? 'Finished' : deadline ? 'Running' : 'Paused'

  useEffect(() => {
    if (!deadline || !session) return
    function tick() { setNow(Date.now()) }
    const interval = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    const finish = window.setTimeout(() => {
      setNow(Date.now())
      if (notify && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('Focus session finished', { body: session.task }) } catch { /* Completion also appears in the planner. */ }
      }
    }, Math.max(0, deadline - Date.now()))
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(finish)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, notify, session?.task])

  async function setNotifications(checked: boolean) {
    setPermissionMessage('')
    if (!checked) { setNotify(false); return }
    if (!('Notification' in window)) {
      setPermissionMessage('Browser notifications are unavailable here.')
      return
    }
    setAsking(true)
    try {
      const permission = await Notification.requestPermission()
      setNotify(permission === 'granted')
      if (permission !== 'granted') setPermissionMessage('Allow notifications in your browser to use this switch.')
    } catch {
      setPermissionMessage('Could not enable notifications. The timer still works here.')
    } finally {
      setAsking(false)
    }
  }

  function start(event: FormEvent) {
    event.preventDefault()
    if (deadline || session === undefined || !validDuration) return
    const timestamp = Date.now()
    const previous = session && !done ? session : null
    const totalMs = previous?.totalMs ?? minutes * 60_000
    const remainingMs = previous?.remainingMs ?? totalMs
    setNow(timestamp)
    void saveSession({ totalMs, remainingMs, deadline: timestamp + remainingMs,
      task: previous?.task ?? task?.title ?? 'Focus session', taskId: previous?.taskId ?? task?.id ?? null })
  }

  function pause() {
    if (!session?.deadline) return
    const remainingMs = Math.max(0, Math.min(session.totalMs, session.deadline - Date.now()))
    void saveSession({ ...session, remainingMs, deadline: null })
  }

  function selectTask(id: string | null) {
    setSelected(id ?? '')
    const estimate = tasks.find(item => item.id === id)?.estimatedMinutes
    if (estimate !== null && estimate !== undefined) setDuration(String(estimate))
  }

  return <section className="focus-timer planner-panel" aria-labelledby="timer-heading">
    <div className="timer-header"><Clock3 size={19} aria-hidden="true" />
      <h2 id="timer-heading" ref={heading} tabIndex={-1}>Focus timer</h2>
      {session && <GlassButton type="button" className="surface-control timer-reset" icon={<RotateCcw />}
        aria-label="Reset timer" tempo="quick" onClick={() => { void saveSession(null); primary.current?.focus() }} />}
    </div>
    {shortcut && session && createPortal(
      <button className="timer-jump" type="button" onClick={() => heading.current?.focus()}>
        <span>Focus timer <span className="metadata">· {status}</span></span>
        <span className="timer-jump-time">{timeLabel(seconds)} <ArrowDown size={16} aria-hidden="true" /></span>
      </button>,
      shortcut,
    )}
    <div className="timer-face">
      <div className="timer-arc" role="progressbar" aria-label="Focus session elapsed" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.floor(elapsed * 100)} style={{ '--arc-sweep': `${elapsed * 180}deg` } as CSSProperties} />
      <div className="timer-display">
        <span className="timer-digits" role="timer" aria-label="Time remaining">{timeLabel(seconds)}</span>
        <span className="timer-state">{session ? status : syncError ? 'Offline' : ''}</span>
      </div>
    </div>
    <form onSubmit={start} className="timer-form">
      <div className="timer-field">
        <label htmlFor="focus-duration">Duration</label>
        <PlannerInput id="focus-duration" type="number" inputMode="numeric" value={duration} min={1} max={180} required
          readOnly={Boolean(session)} onValueChange={setDuration} end="min" />
      </div>
      <div className="timer-field">
        {session ? <><span className="field-label">Task</span><p className="timer-task" title={session.task}>{session.task}</p></>
          : <GlassSelect label="Task" className="planner-select" tempo="quick" value={task?.id ?? null}
            placeholder="Choose a task" onValueChange={selectTask}
            options={tasks.filter(item => item.status === 'pending' || item.id === task?.id)
              .map(item => ({ value: item.id, label: item.title }))} />}
      </div>
      <GlassButton ref={primary} type={deadline ? 'button' : 'submit'} size="lg" material="tinted" className="primary-glass timer-primary"
        icon={deadline ? <Pause /> : <Play />} iconPosition="start" tempo="quick"
        disabled={session === undefined || Boolean(syncError)} onClick={deadline ? event => { event.preventDefault(); pause() } : undefined}>
        {deadline ? 'Pause' : done ? 'Start again' : session ? 'Resume' : 'Start timer'}
      </GlassButton>
    </form>
    <div className="timer-notify toggle-row">
      <Bell size={15} aria-hidden="true" />
      <Switch label="Notify when finished" labelSide="left" size="sm" theme="light" checked={notify} disabled={asking}
        color="#175CD3" onChange={checked => void setNotifications(checked)} />
    </div>
    {permissionMessage && <p className="metadata" role="status">{permissionMessage}</p>}
    <p role="status" className="screen-reader">{done ? 'Focus session finished' : ''}</p>
  </section>
}
