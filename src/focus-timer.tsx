import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, Bell, Clock3, Pause, Play, RotateCcw } from 'lucide-react'
import type { Task } from '../shared/plan.ts'
import { Switch } from './vendor/liquid-glass/controls/Switch.tsx'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { PlannerInput } from './planner-input.tsx'
import { GlassSelect } from './vendor/liquid-glass/glass-select.tsx'

type Session = {
  seconds: number
  deadline: number | null
  task: string
}

const defaultMinutes = 25

function timeLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function FocusTimer({ tasks, next, shortcut }: { tasks: Task[]; next?: Task; shortcut: HTMLDivElement | null }) {
  const [duration, setDuration] = useState(String(defaultMinutes))
  const [selected, setSelected] = useState('')
  const [session, setSession] = useState<Session>()
  const [now, setNow] = useState(0)
  const [notify, setNotify] = useState(false)
  const [permissionMessage, setPermissionMessage] = useState('')
  const [asking, setAsking] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const task = tasks.find(item => item.id === selected) ?? next
  const deadline = session?.deadline
  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : session?.seconds
  const done = seconds === 0
  const status = done ? 'Finished' : deadline ? 'Running' : 'Paused'

  useEffect(() => {
    if (!deadline || !session) return
    function tick() { setNow(Date.now()) }
    const interval = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    const finish = window.setTimeout(() => {
      setSession(current => current?.deadline === deadline ? { ...current, deadline: null, seconds: 0 } : current)
      if (notify && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('Focus session finished', { body: session.task }) } catch { /* Completion also appears in the planner. */ }
      }
    }, Math.max(0, deadline - Date.now()))
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(finish)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, session, notify])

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
    if (deadline) return
    const minutes = Number(duration)
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) return
    const timestamp = Date.now()
    const remaining = session && !done ? session.seconds : minutes * 60
    setNow(timestamp)
    setSession({ seconds: remaining, deadline: timestamp + remaining * 1000, task: session && !done ? session.task : task?.title ?? 'Focus session' })
  }

  function pause() {
    if (!session?.deadline) return
    const remaining = Math.max(0, Math.ceil((session.deadline - Date.now()) / 1000))
    setSession({ ...session, seconds: remaining, deadline: null })
  }

  return <section className="focus-timer" aria-labelledby="timer-heading">
    <div className="timer-header"><Clock3 size={19} aria-hidden="true" />
      <h2 id="timer-heading" ref={heading} tabIndex={-1}>Focus timer</h2>
    </div>
    {shortcut && session && createPortal(
      <button className="timer-jump" type="button" onClick={() => heading.current?.focus()}>
        <span>Focus timer <span className="metadata">· {status}</span></span>
        <span className="timer-jump-time">{timeLabel(seconds ?? 0)} <ArrowDown size={16} aria-hidden="true" /></span>
      </button>,
      shortcut,
    )}
    <form onSubmit={start} className="timer-form">
      <div className="timer-field">
        {session ? <><span className="field-label">{status}</span>
          <div className="timer-digits" role="timer" aria-label="Time remaining">{timeLabel(seconds ?? 0)}</div></>
          : <><label htmlFor="focus-duration">Duration</label>
            <div className="timer-duration">
              <PlannerInput id="focus-duration" type="number" inputMode="numeric" value={duration} min={1} max={180} required
                onValueChange={setDuration} end="min" />
            </div></>}
      </div>
      <div className="timer-field">
        {session ? <><span className="field-label">Task</span><p className="timer-task" title={session.task}>{session.task}</p></>
          : <GlassSelect label="Task" className="planner-select" tempo="quick" value={task?.id ?? null}
            placeholder="Choose a task" onValueChange={id => setSelected(id ?? '')}
            options={tasks.filter(item => item.status === 'pending' || item.id === task?.id)
              .map(item => ({ value: item.id, label: item.title }))} />}
      </div>
      <div className="timer-actions">
        {deadline ? <GlassButton key="pause" type="button" size="lg" className="surface-control" icon={<Pause />} iconPosition="start" tempo="quick"
          onClick={event => { event.preventDefault(); pause() }}>Pause</GlassButton>
          : <GlassButton key="start" type="submit" size="lg" material="tinted" className="primary-glass" icon={<Play />} iconPosition="start" tempo="quick">
            {done ? 'Start again' : session ? 'Resume' : 'Start timer'}
          </GlassButton>}
        {session && <GlassButton type="button" size="lg" className="surface-control timer-reset" icon={<RotateCcw />}
          aria-label="Reset timer" tempo="quick" onClick={() => setSession(undefined)} />}
      </div>
    </form>
    <div className="timer-notify toggle-row">
      <Bell size={15} aria-hidden="true" />
      <Switch label="Notify when finished" labelSide="left" size="sm" theme="light" checked={notify} disabled={asking}
        color="#175CD3" onChange={checked => void setNotifications(checked)} />
    </div>
    {permissionMessage && <p className="metadata" role="status">{permissionMessage}</p>}
    <p role="status" className={done ? 'timer-complete' : 'screen-reader'}>{done ? 'Focus session finished' : ''}</p>
  </section>
}
