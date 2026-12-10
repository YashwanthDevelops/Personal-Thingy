import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, Clock3, Ellipsis, Minus, Pencil, Plus, Sparkles, Trash2, Undo2 } from 'lucide-react'
import { minutesLimit, planTime } from '../shared/plan.ts'
import type { DailyPlan, Task, TaskDetails } from '../shared/plan.ts'
import type { PlanChange } from '../server/changes.ts'
import { TaskEditor } from './task-editor.tsx'
import { Assistant } from './assistant.tsx'
import { FocusTimer } from './focus-timer.tsx'
import type { PlannerProposal } from '../shared/proposals.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassSelect } from './vendor/liquid-glass/glass-select.tsx'
import { PlannerInput } from './planner-input.tsx'
import { Checkbox } from './vendor/liquid-glass/controls/Checkbox.tsx'
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuSeparator, GlassDropdownMenuTrigger } from './vendor/liquid-glass/glass-dropdown-menu.tsx'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' })

interface TodayProps {
  plan: DailyPlan
  busy: boolean
  error: string
  clearError: () => void
  save: (path: string, body: object) => Promise<boolean>
  aiAvailable?: boolean
  propose: (mode: 'morning' | 'recap', note: string) => Promise<PlannerProposal | undefined>
  confirmProposal: (id: string) => Promise<boolean>
}

export function Today({ plan, busy, error, clearError, save, aiAvailable, propose, confirmProposal }: TodayProps) {
  const [budgetInput, setBudgetInput] = useState<string>()
  const [editor, setEditor] = useState<{ mode: 'new' | 'edit'; id: string }>()
  const [editorOpen, setEditorOpen] = useState(false)
  const [deleted, setDeleted] = useState<Task>()
  const [notice, setNotice] = useState('')
  const [assistantOpen, setAssistantOpen] = useState(false)
  const nextRow = useRef<HTMLLIElement>(null)
  const planDetails = useRef<HTMLDetailsElement>(null)
  const goalField = useRef<HTMLElement>(null)
  const [timerShortcut, setTimerShortcut] = useState<HTMLDivElement | null>(null)
  const openedPlan = useRef('')
  const { tasks, availableMinutes, accepted } = plan
  const { planned, optional, unestimated } = planTime(tasks)
  const remaining = availableMinutes === null ? null : availableMinutes - planned
  const completed = tasks.filter(task => task.status === 'done').length
  const next = tasks.find(task => task.status === 'pending' && !task.optional)
    ?? tasks.find(task => task.status === 'pending')
  const edited = tasks.find(task => task.id === editor?.id)
  const availability = budgetInput ?? String(availableMinutes ?? '')
  const required = tasks.filter(task => !task.optional)
  const goal = required.find(task => task.id === plan.commitment)
  const hasTasks = tasks.length > 0

  useEffect(() => {
    if (openedPlan.current === plan.id) return
    openedPlan.current = plan.id
    if (accepted) nextRow.current?.scrollIntoView({ block: 'nearest' })
  }, [accepted, plan.id])

  async function change(body: PlanChange, message?: string) {
    setNotice('')
    const success = await save('today/change', body)
    if (success && message) setNotice(message)
    return success
  }

  async function saveAvailability(event: FormEvent) {
    event.preventDefault()
    if (await change({ action: 'availability', minutes: availability === '' ? null : Number(availability) }, 'Available time saved.')) {
      setBudgetInput(undefined)
    }
  }

  function openEditor(task?: Task) {
    clearError()
    setEditor(task ? { mode: 'edit', id: task.id } : { mode: 'new', id: crypto.randomUUID() })
    setEditorOpen(true)
  }

  function closeEditor() {
    setEditorOpen(false)
  }

  function focusDailyGoal() {
    const details = planDetails.current
    if (!details) return
    if (!details.open) {
      details.dataset.jumpOpen = ''
      details.open = true
    }
    requestAnimationFrame(() => {
      goalField.current?.querySelector<HTMLButtonElement>('[role="combobox"]')?.focus()
    })
  }

  function finishClosingEditor() {
    clearError()
    setEditor(undefined)
  }

  async function saveTask(details: TaskDetails) {
    if (!editor) return
    if (editor.mode === 'new') {
      if (!await save('today/tasks', { ...details, taskId: editor.id })) return
      setNotice('Task added.')
    } else if (!edited || !await change({ action: 'details', id: edited.id, revision: edited.revision, details }, 'Task updated.')) {
      return
    }
    closeEditor()
  }

  async function remove(task: Task) {
    if (await change({ action: 'delete', id: task.id, revision: task.revision })) {
      setDeleted({ ...task, revision: task.revision + 1 })
    }
  }

  async function undo() {
    if (deleted && await change({ action: 'restore', id: deleted.id, revision: deleted.revision }, 'Task restored.')) {
      setDeleted(undefined)
    }
  }

  const percentage = availableMinutes
    ? Math.min(100, (planned / availableMinutes) * 100)
    : Number(planned > 0 && availableMinutes !== null) * 100
  const manualEntry = <GlassButton size="lg" material={!hasTasks && aiAvailable ? 'clear' : 'tinted'}
    className={!hasTasks && aiAvailable ? 'surface-control' : 'primary-glass'} icon={<Plus />} iconPosition="start" tempo="quick"
    disabled={busy} onClick={() => openEditor()}>Add task</GlassButton>

  return (
    <main className="page workspace">
      <header className="day-heading">
        <time dateTime={plan.localDate} className="date">{dateFormat.format(new Date(plan.localDate))}</time>
        <h1>Today</h1>
      </header>
      {error && !editor && <p className="message error" role="alert">{error}</p>}
      {!hasTasks && !aiAvailable && <section className="empty-today surface">
        <h2>No tasks yet</h2>
        {manualEntry}
      </section>}
      <div id="today-assistant" data-populated={hasTasks || undefined} hidden={!aiAvailable || (hasTasks && !assistantOpen)}>
        <Assistant plan={plan} propose={propose} confirm={confirmProposal} available={aiAvailable} busy={busy}
          manualEntry={hasTasks ? undefined : manualEntry} />
      </div>
      {hasTasks && <div ref={setTimerShortcut} className="timer-shortcut" />}
      {hasTasks && <div className="workspace-grid">
        <section className="task-column" aria-labelledby="tasks-heading">
          <header className="section-heading task-toolbar">
            <h2 id="tasks-heading">Tasks</h2>
            <div className="task-actions">
              {manualEntry}
              {aiAvailable && <GlassButton size="lg" className="surface-control" icon={<Sparkles />} iconPosition="start" tempo="quick"
                disabled={busy} aria-expanded={assistantOpen} aria-controls="today-assistant"
                onClick={() => { clearError(); setAssistantOpen(value => !value) }}>AI entry</GlassButton>}
            </div>
          </header>
          <div className="task-panel planner-panel">
            <div className="today-summary">
              <p className="metadata">{completed} of {tasks.length} complete</p>
              {required.length > 0 && <button type="button" className="goal-link" onClick={focusDailyGoal}>
                {goal && plan.commitmentTarget !== null ? `Daily goal · ${goal.completedQuantity}/${plan.commitmentTarget}` : 'Set daily goal'}
              </button>}
            </div>
            <div className="task-meter" role="progressbar" aria-label="Tasks completed" aria-valuemin={0}
              aria-valuemax={tasks.length} aria-valuenow={completed}>
              <span style={{ transform: `scaleX(${completed / tasks.length})` }} />
            </div>
              <ul className="tasks">
                {tasks.map((task, index) => {
                  const done = task.status === 'done'
                  const progress = (amount: number) => void change({ action: 'progress', id: task.id, revision: task.revision, amount },
                    `${task.title} · ${amount}/${task.targetQuantity}`)
                  const go = (direction: 'up' | 'down', neighbor: Task) => void change({ action: 'move', id: task.id,
                    neighborId: neighbor.id, direction }, `Task moved ${direction}.`)
                  return (
                    <li ref={next?.id === task.id ? nextRow : undefined}
                      style={{ viewTransitionName: `planner-task-${task.id}` }}
                      className={`task-row${next?.id === task.id ? ' up-next' : ''}${done ? ' task-done' : ''}`} key={task.id}>
                      <div className="task-check">
                        <Checkbox shape="circle" theme="light" color="#175CD3" label="" ariaLabel={`Complete ${task.title}`}
                          checked={done} controlled disabled={busy} onChange={checked => progress(checked ? task.targetQuantity : 0)} />
                      </div>
                      <div className="task-content">
                        <span className="next-label" aria-hidden={next?.id !== task.id}>Up next</span>
                        <button className="task-title" type="button" disabled={busy} onClick={() => openEditor(task)}>{task.title}</button>
                        {(task.estimatedMinutes !== null || task.optional) && <p className="metadata task-meta">
                          {task.estimatedMinutes !== null && <span><Clock3 size={13} /> {task.estimatedMinutes} min</span>}
                          {task.optional && <span>Optional</span>}
                        </p>}
                        {task.nextStep && <p className="task-note">{task.nextStep}</p>}
                      </div>
                      {task.targetQuantity > 1 && <div className="quantity">
                        <button className="icon-button" type="button" aria-label={`Decrease progress for ${task.title}`}
                          disabled={busy || task.completedQuantity === 0} onClick={() => progress(task.completedQuantity - 1)}><Minus size={15} /></button>
                        <span aria-label={`${task.completedQuantity} of ${task.targetQuantity}`}>{task.completedQuantity}/{task.targetQuantity}</span>
                        <button className="icon-button" type="button" aria-label={`Increase progress for ${task.title}`}
                          disabled={busy || done} onClick={() => progress(task.completedQuantity + 1)}><Plus size={15} /></button>
                      </div>}
                      <GlassDropdownMenu tempo="quick">
                        <GlassDropdownMenuTrigger aria-label={`Actions for ${task.title}`} className="row-menu" disabled={busy}>
                          <Ellipsis aria-hidden="true" />
                        </GlassDropdownMenuTrigger>
                        <GlassDropdownMenuContent align="end" className="task-menu">
                          <GlassDropdownMenuItem onSelect={() => openEditor(task)}><Pencil /> Edit task</GlassDropdownMenuItem>
                          <GlassDropdownMenuItem disabled={index === 0} onSelect={() => go('up', tasks[index - 1])}><ArrowUp /> Move up</GlassDropdownMenuItem>
                          <GlassDropdownMenuItem disabled={index === tasks.length - 1} onSelect={() => go('down', tasks[index + 1])}><ArrowDown /> Move down</GlassDropdownMenuItem>
                          <GlassDropdownMenuSeparator />
                          <GlassDropdownMenuItem destructive onSelect={() => void remove(task)}><Trash2 /> Delete task</GlassDropdownMenuItem>
                        </GlassDropdownMenuContent>
                      </GlassDropdownMenu>
                    </li>
                  )
                })}
              </ul>
          </div>
        </section>
        <aside className="today-side" aria-label="Daily planning summary">
          <FocusTimer tasks={tasks} next={next} shortcut={timerShortcut} />
          <details className="plan-details planner-panel" ref={planDetails} onToggle={event => {
            if (!event.currentTarget.open) delete event.currentTarget.dataset.jumpOpen
          }}>
          <summary className="disclosure">Plan details</summary>
          {required.length > 0 && <section className="goal-card" aria-label="Daily goal settings" ref={goalField}>
            <GlassSelect label="Daily goal" value={goal?.id ?? null} disabled={busy} placeholder="Choose a task"
              className="planner-select" tempo="quick"
              options={[{ value: 'none', label: 'No daily goal' }, ...required.map(task => ({ value: task.id, label: task.title }))]}
              onValueChange={id => void change({ action: 'commitment', id: id === 'none' ? null : id }, 'Daily goal saved.')} />
            <p className="metadata">{goal && plan.commitmentTarget !== null
              ? `${goal.completedQuantity}/${plan.commitmentTarget} toward today’s goal`
              : 'Complete any required task to count today toward your streak.'}</p>
          </section>}
          <section className="budget" aria-labelledby="budget-heading">
          <h2 id="budget-heading">Time budget</h2>
          <form onSubmit={event => void saveAvailability(event)} className="budget-form">
            <label htmlFor="available-minutes">Available time (min)</label>
            <div className="form-row">
              <PlannerInput id="available-minutes" type="number" inputMode="numeric" min="0" max={minutesLimit} value={availability}
                placeholder="Set minutes" readOnly={busy} onValueChange={setBudgetInput} />
              <GlassButton type="submit" size="lg" className="surface-control" disabled={busy || availability === String(availableMinutes ?? '')}>Save</GlassButton>
            </div>
          </form>
          <dl className="time-summary">
            <div><dt>Planned</dt><dd>{planned} min</dd></div>
            {optional > 0 && <div><dt>Includes optional work</dt><dd>{optional} min</dd></div>}
          </dl>
          {remaining !== null && <>
            <div className={`budget-track${remaining < 0 ? ' exceeded' : ''}`} aria-hidden="true">
              <span style={{ transform: `scaleX(${percentage / 100})` }} />
            </div>
            <p className={remaining < 0 ? 'budget-caption error' : 'budget-caption metadata'} aria-live="polite">
              {remaining < 0 ? `Over by ${Math.abs(remaining)} min` : `${remaining} min free`}
            </p>
          </>}
          {unestimated > 0 && <p className="metadata estimate-note">{unestimated} {unestimated === 1 ? 'task has' : 'tasks have'} no estimate.</p>}
          <div className="budget-footer">
            {accepted && <p className="accepted"><Check size={16} /> Plan accepted</p>}
            <GlassButton className="surface-control" icon={accepted ? <Pencil /> : <Check />} iconPosition="start" tempo="quick"
              disabled={busy || (!accepted && (tasks.length === 0 || availability !== String(availableMinutes ?? '')))}
              onClick={() => void change({ action: 'accept', accepted: !accepted }, accepted ? 'Plan reopened.' : 'Plan accepted.')}>
              {accepted ? 'Reopen plan' : 'Accept plan'}
            </GlassButton>
          </div>
          </section>
          </details>
        </aside>
      </div>}
      {deleted && <div className="undo-bar">
        <p role="status">Task deleted.</p>
        <GlassButton className="surface-control" size="sm" icon={<Undo2 />} iconPosition="start" disabled={busy}
          onClick={() => void undo()}>Undo</GlassButton>
      </div>}
      <p className="screen-reader" role="status">{notice}</p>
      {editor && <TaskEditor key={editor.id} open={editorOpen} mode={editor.mode} task={edited} busy={busy}
        requestClose={closeEditor} closed={finishClosingEditor}
        error={error || (editor.mode === 'edit' && !edited ? 'This task is no longer available.' : '')} submit={details => void saveTask(details)} />}
    </main>
  )
}
