import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import { minutesLimit, quantityLimit, taskTitleLimit } from '../shared/plan.ts'
import type { Routine } from '../shared/routines.ts'
import { formatError, request } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './vendor/liquid-glass/glass-dialog.tsx'

function newRoutine(): Routine {
  return { id: crypto.randomUUID(), title: '', schedule: 'daily', kind: 'task', targetQuantity: 1,
    optional: false, enabled: true, estimatedMinutes: null }
}

export function Routines({ close, updatePlan }: { close: () => void; updatePlan: (plan: DailyPlan) => void }) {
  const [routines, setRoutines] = useState<Routine[]>()
  const [draft, setDraft] = useState<Routine>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    request('routines', undefined, controller.signal).then(response => response.json() as Promise<Routine[]>)
      .then(data => { if (!controller.signal.aborted) setRoutines(data) })
      .catch(error => { if (!controller.signal.aborted) setError(formatError(error)) })
    return () => controller.abort()
  }, [attempt])

  async function save(path: string, body: object) {
    setBusy(true)
    setError('')
    try {
      const response = await request(path, body)
      const updated = await response.json() as { routines: Routine[]; plan: DailyPlan }
      setRoutines(updated.routines)
      updatePlan(updated.plan)
      setDraft(undefined)
    } catch (error) {
      setError(formatError(error))
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft?.title.trim()) return
    void save('routines/save', draft)
  }

  return <GlassDialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <GlassDialogContent className="task-pane" tint={0.94}>
    <div className="routine-body">
      <div className="editor-heading"><GlassDialogTitle>{draft ? routines?.some(routine => routine.id === draft.id) ? 'Edit routine' : 'New routine' : 'Routines'}</GlassDialogTitle>
        <button type="button" className="icon-button" aria-label="Close routines" disabled={busy} onClick={close}><X /></button></div>
      {error && <p role="alert" className="error">{error}</p>}
      {draft ? <form onSubmit={submit}>
        {routines?.some(routine => routine.id === draft.id) && <p className="metadata">Changes apply to future tasks.</p>}
        <label>Routine name
          <input key={draft.id} autoFocus required maxLength={taskTitleLimit} value={draft.title} readOnly={busy}
            onChange={event => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <div className="editor-fields">
          <label>Schedule
            <select value={draft.schedule} disabled={busy}
              onChange={event => setDraft({ ...draft, schedule: event.target.value === 'weekdays' ? 'weekdays' : 'daily' })}>
              <option value="daily">Every day</option><option value="weekdays">Weekdays</option>
            </select>
          </label>
          <label>Estimate (min)
            <input type="number" min="1" max={minutesLimit} value={draft.estimatedMinutes ?? ''} readOnly={busy}
              onChange={event => setDraft({ ...draft, estimatedMinutes: event.target.value ? Number(event.target.value) : null })} />
          </label>
        </div>
        {draft.kind === 'task' ? <label>Target quantity
          <input type="number" min="1" max={quantityLimit} value={Number.isNaN(draft.targetQuantity) ? '' : draft.targetQuantity} required readOnly={busy}
            onChange={event => setDraft({ ...draft, targetQuantity: event.target.valueAsNumber })} />
        </label> : <p className="metadata">Instagram alternates recording and editing after you complete each step.</p>}
        <label className="check-label"><input type="checkbox" checked={draft.optional} disabled={busy}
          onChange={event => setDraft({ ...draft, optional: event.target.checked })} /> Optional task</label>
        <label className="check-label"><input type="checkbox" checked={draft.enabled} disabled={busy}
          onChange={event => setDraft({ ...draft, enabled: event.target.checked })} /> Active</label>
        <div className="editor-footer">
          <GlassButton type="button" className="surface-control" disabled={busy} onClick={() => { setDraft(undefined); setError('') }}>Cancel</GlassButton>
          <GlassButton type="submit" material="tinted" className="primary-glass" disabled={busy || !draft.title.trim()}>Save routine</GlassButton>
        </div>
      </form> : <>
        {routines ? routines.length ? <ul className="routine-list">
          {routines.map(routine => <li key={routine.id}><button type="button" disabled={busy}
            onClick={() => { setError(''); setDraft(routine) }}>
            <strong>{routine.title}</strong>
            <span className="metadata">{routine.enabled ? routine.schedule === 'daily' ? 'Every day' : 'Weekdays' : 'Paused'}
              {routine.optional ? ' · Optional' : ''}{routine.targetQuantity > 1 ? ` · Target ${routine.targetQuantity}` : ''}</span>
          </button></li>)}
        </ul> : <p className="metadata">Add your own routine or start with your placement, project, and publishing tasks.</p>
          : error ? <GlassButton type="button" className="surface-control" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry</GlassButton>
          : <p role="status" className="metadata">Loading routines…</p>}
        {routines && <div className="routine-actions">
          <GlassButton material="tinted" className="primary-glass" icon={<Plus />} iconPosition="start" disabled={busy}
            onClick={() => { setError(''); setDraft(newRoutine()) }}>New routine</GlassButton>
          {routines.length === 0 && <GlassButton className="surface-control" disabled={busy}
            onClick={() => void save('routines/starter', {})}>Add starter routines</GlassButton>}
        </div>}
      </>}
    </div>
    </GlassDialogContent>
  </GlassDialog>
}
