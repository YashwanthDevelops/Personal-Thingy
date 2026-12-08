import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import { minutesLimit, nextStepLimit, quantityLimit, taskTitleLimit } from '../shared/plan.ts'
import type { Task, TaskDetails } from '../shared/plan.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'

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
  task?: Task
  busy: boolean
  error: string
  close: () => void
  submit: (details: TaskDetails) => void
}

export function TaskEditor({ mode, task, busy, error, close, submit }: TaskEditorProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [edits, setEdits] = useState<Partial<ReturnType<typeof fields>>>({})
  const values = { ...fields(task), ...edits }
  const title = mode === 'new' ? 'Add task' : 'Edit task'

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => element.close()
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
    <dialog ref={dialog} className="editor" aria-labelledby="editor-heading" onCancel={event => {
      event.preventDefault()
      if (!busy) close()
    }}>
      <form onSubmit={handleSubmit}>
        <div className="editor-heading">
          <h2 id="editor-heading">{title}</h2>
          <button className="icon-button" type="button" aria-label="Close task editor" disabled={busy} onClick={close}><X /></button>
        </div>
        <label>Task name
          <input autoFocus required maxLength={taskTitleLimit} value={values.title} readOnly={busy}
            onChange={event => setEdits({ ...edits, title: event.target.value })} />
        </label>
        <div className="editor-fields">
          <label>Estimate (min)
            <input type="number" min="1" max={minutesLimit} value={values.estimate} readOnly={busy} placeholder="Optional"
              onChange={event => setEdits({ ...edits, estimate: event.target.value })} />
          </label>
          <label>Target quantity
            <input type="number" min={Math.max(1, task?.completedQuantity ?? 0)} max={quantityLimit} value={values.target} required readOnly={busy}
              onChange={event => setEdits({ ...edits, target: event.target.value })} />
          </label>
        </div>
        <label>Next step
          <textarea rows={2} maxLength={nextStepLimit} value={values.note} readOnly={busy} placeholder="Where to pick up"
            onChange={event => setEdits({ ...edits, note: event.target.value })} />
        </label>
        <label className="check-label">
          <input type="checkbox" checked={values.optional} disabled={busy}
            onChange={event => setEdits({ ...edits, optional: event.target.checked })} /> Optional task
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="editor-footer">
          <button type="button" className="quiet-button" disabled={busy} onClick={close}>Cancel</button>
          <GlassButton material="tinted" className="primary-glass" tempo="quick" type="submit"
            disabled={busy || !values.title.trim() || (mode === 'edit' && !task)}>
            {busy ? 'Saving…' : mode === 'new' ? 'Add task' : 'Save changes'}
          </GlassButton>
        </div>
      </form>
    </dialog>
  )
}
