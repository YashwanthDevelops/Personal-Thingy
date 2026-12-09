import { useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { minutesLimit, nextStepLimit, quantityLimit, taskTitleLimit } from '../shared/plan.ts'
import type { Task, TaskDetails } from '../shared/plan.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { PlannerInput } from './planner-input.tsx'
import { Checkbox } from './vendor/liquid-glass/controls/Checkbox.tsx'
import { PlannerDialog } from './planner-dialog.tsx'

function fields(task?: Task) {
  return {
    title: task?.title ?? '',
    estimate: String(task?.estimatedMinutes ?? ''),
    target: String(task?.targetQuantity ?? 1),
    note: task?.nextStep ?? '',
    optional: task?.optional ?? false,
  }
}

interface TaskEditorProps {
  mode: 'new' | 'edit'
  open: boolean
  task?: Task
  busy: boolean
  error: string
  requestClose: () => void
  closed: () => void
  submit: (details: TaskDetails) => void
}

export function TaskEditor({ mode, open, task, busy, error, requestClose, closed, submit }: TaskEditorProps) {
  const field = useRef<HTMLInputElement>(null)
  const [edits, setEdits] = useState<Partial<ReturnType<typeof fields>>>({})
  const [showDetails, setShowDetails] = useState(() => Boolean(task && (task.targetQuantity > 1 || task.nextStep || task.optional)))
  const values = { ...fields(task), ...edits }
  const title = mode === 'new' ? 'Add task' : 'Edit task'

  useLayoutEffect(() => {
    const trigger = document.activeElement
    return () => { if (trigger instanceof HTMLElement) trigger.focus() }
  }, [])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!values.title.trim()) return
    submit({
      title: values.title.trim(),
      estimatedMinutes: values.estimate === '' ? null : Number(values.estimate),
      targetQuantity: Number(values.target),
      nextStep: values.note.trim() || null,
      optional: values.optional,
    })
  }

  return (
    <PlannerDialog open={open} title={title} busy={busy} requestClose={requestClose} closed={closed}
      initialFocus={() => field.current} onSubmit={handleSubmit} actions={<>
        <GlassButton type="button" size="lg" className="surface-control" disabled={busy} onClick={requestClose}>Cancel</GlassButton>
        <GlassButton material="tinted" size="lg" className="primary-glass" tempo="quick" type="submit"
          disabled={busy || !values.title.trim() || (mode === 'edit' && !task)}>
          {busy ? 'Saving…' : mode === 'new' ? 'Add task' : 'Save changes'}
        </GlassButton>
      </>}>
        <div className="form-field">
          <label htmlFor="task-name">Task name</label>
          <PlannerInput id="task-name" ref={field} required maxLength={taskTitleLimit} value={values.title} readOnly={busy}
            onValueChange={value => setEdits({ ...edits, title: value })} />
        </div>
        <label>Estimate (min)
          <input className="plain-field" type="number" min="1" max={minutesLimit} value={values.estimate} readOnly={busy} placeholder="Optional"
            onChange={event => setEdits({ ...edits, estimate: event.target.value })} />
        </label>
        <details className="editor-details" open={showDetails} onToggle={event => setShowDetails(event.currentTarget.open)}>
          <summary className="disclosure">More details</summary>
          <div className="editor-extra">
            <label>Target quantity
              <input className="plain-field" type="number" min={Math.max(1, task?.completedQuantity ?? 0)} max={quantityLimit} value={values.target} required readOnly={busy}
                onInvalid={event => {
                  const details = event.currentTarget.closest('details')
                  if (details) details.open = true
                }}
                onChange={event => setEdits({ ...edits, target: event.target.value })} />
            </label>
            <label>Next step
              <textarea className="plain-field" rows={2} maxLength={nextStepLimit} value={values.note} readOnly={busy} placeholder="Where to pick up"
                onChange={event => setEdits({ ...edits, note: event.target.value })} />
            </label>
            <Checkbox label="Optional task" theme="light" color="#175CD3" checked={values.optional} disabled={busy}
              onChange={optional => setEdits({ ...edits, optional })} />
          </div>
        </details>
        {error && <p className="error" role="alert">{error}</p>}
    </PlannerDialog>
  )
}
