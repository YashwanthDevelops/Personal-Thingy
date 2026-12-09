import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import { minutesLimit, quantityLimit, taskTitleLimit } from '../shared/plan.ts'
import type { Routine } from '../shared/routines.ts'
import { formatError, request } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { PlannerDialog } from './planner-dialog.tsx'
import { PlannerInput } from './planner-input.tsx'
import { GlassSelect } from './vendor/liquid-glass/glass-select.tsx'
import { Switch } from './vendor/liquid-glass/controls/Switch.tsx'

function newRoutine(): Routine {
  return { id: crypto.randomUUID(), title: '', schedule: 'daily', kind: 'task', targetQuantity: 1,
    optional: false, enabled: true, estimatedMinutes: null }
}

export function Routines({ open, requestClose, closed, updatePlan }: {
  open: boolean; requestClose: () => void; closed: () => void; updatePlan: (plan: DailyPlan) => void
}) {
  const [routines, setRoutines] = useState<Routine[]>()
  const [draft, setDraft] = useState<Routine>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const nameField = useRef<HTMLInputElement>(null)
  const newButton = useRef<HTMLButtonElement>(null)
  const editing = draft && routines?.some(routine => routine.id === draft.id)
  const editorVisible = Boolean(draft)
  const editingStarted = useRef(false)

  useEffect(() => {
    if (editorVisible) {
      editingStarted.current = true
      nameField.current?.focus()
    } else if (editingStarted.current) {
      newButton.current?.focus()
    }
  }, [editorVisible])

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

  function edit(routine: Routine) {
    setError('')
    setDraft(routine)
  }

  return <PlannerDialog open={open} title={draft ? editing ? 'Edit routine' : 'New routine' : 'Routines'}
    busy={busy} requestClose={requestClose} closed={closed} className="routine-pane"
    onSubmit={submit}
    actions={draft ? <>
      <GlassButton type="button" size="lg" className="surface-control" disabled={busy}
        onClick={() => { setDraft(undefined); setError('') }}>Cancel</GlassButton>
      <GlassButton type="submit" size="lg" material="tinted" className="primary-glass" disabled={busy || !draft.title.trim()}>
        {busy ? 'Saving…' : 'Save routine'}
      </GlassButton>
    </> : routines && <>
      {routines.length === 0 && <GlassButton size="lg" className="surface-control" disabled={busy}
        onClick={() => void save('routines/starter', {})}>Add starter routines</GlassButton>}
      <GlassButton ref={newButton} size="lg" material="tinted" className="primary-glass" icon={<Plus />} iconPosition="start" disabled={busy}
        onClick={() => edit(newRoutine())}>New routine</GlassButton>
    </>}>
      {error && <p role="alert" className="error">{error}</p>}
      {draft ? <div className="routine-form">
        {editing && <p className="metadata">Changes apply to future tasks.</p>}
        <div className="form-field">
          <label htmlFor="routine-name">Routine name</label>
          <PlannerInput id="routine-name" ref={nameField} required maxLength={taskTitleLimit} value={draft.title} readOnly={busy}
            onValueChange={title => setDraft({ ...draft, title })} />
        </div>
        <div className="editor-fields">
          <GlassSelect label="Schedule" className="planner-select" tempo="quick" value={draft.schedule} disabled={busy}
            options={[{ value: 'daily', label: 'Every day' }, { value: 'weekdays', label: 'Weekdays' }]}
            onValueChange={value => setDraft({ ...draft, schedule: value === 'weekdays' ? 'weekdays' : 'daily' })} />
          <label>Estimate (min)
            <input className="plain-field" type="number" min="1" max={minutesLimit} value={draft.estimatedMinutes ?? ''} readOnly={busy}
              onChange={event => setDraft({ ...draft, estimatedMinutes: event.target.value ? Number(event.target.value) : null })} />
          </label>
        </div>
        {draft.kind === 'task' ? <label>Target quantity
          <input className="plain-field" type="number" min="1" max={quantityLimit} value={Number.isNaN(draft.targetQuantity) ? '' : draft.targetQuantity} required readOnly={busy}
            onChange={event => setDraft({ ...draft, targetQuantity: event.target.valueAsNumber })} />
        </label> : <p className="metadata">Instagram alternates recording and editing after you complete each step.</p>}
        <div className="toggle-row">
          <Switch label="Optional task" labelSide="left" theme="light" color="#175CD3" size="sm" checked={draft.optional}
            disabled={busy} onChange={optional => setDraft({ ...draft, optional })} />
        </div>
        <div className="toggle-row">
          <Switch label="Active" labelSide="left" theme="light" color="#175CD3" size="sm" checked={draft.enabled}
            disabled={busy} onChange={enabled => setDraft({ ...draft, enabled })} />
        </div>
      </div> : <>
        {routines ? routines.length ? <ul className="routine-list">
          {routines.map(routine => <li key={routine.id}><button type="button" disabled={busy}
            onClick={() => edit(routine)}>
            <span className="routine-text"><strong>{routine.title}</strong>
              <span className="metadata">{routine.enabled ? routine.schedule === 'daily' ? 'Every day' : 'Weekdays' : 'Paused'}
                {routine.optional ? ' · Optional' : ''}{routine.targetQuantity > 1 ? ` · Target ${routine.targetQuantity}` : ''}</span>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button></li>)}
        </ul> : <p className="metadata">Add your own routine or start with your placement, project, and publishing tasks.</p>
          : error ? <GlassButton type="button" className="surface-control" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry</GlassButton>
          : <p role="status" className="metadata">Loading routines…</p>}
      </>}
  </PlannerDialog>
}
