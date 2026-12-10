import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check, Sparkles } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
import { formatError } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassActionButton } from './vendor/liquid-glass/glass-action-button.tsx'
import { GlassTabs } from './vendor/liquid-glass/glass-tabs.tsx'

const modes = [{ value: 'morning', label: 'Morning plan' }, { value: 'recap', label: 'Evening recap' }] as const

interface AssistantProps {
  plan: DailyPlan
  propose: (mode: 'morning' | 'recap', note: string) => Promise<PlannerProposal | undefined>
  confirm: (proposalId: string) => Promise<boolean>
  available?: boolean
  busy: boolean
  manualEntry?: ReactNode
}

export function Assistant({ plan, propose, confirm, available, busy, manualEntry }: AssistantProps) {
  const [mode, setMode] = useState<'morning' | 'recap'>('morning')
  const [note, setNote] = useState('')
  const [proposal, setProposal] = useState<PlannerProposal>()
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const noteField = useRef<HTMLTextAreaElement>(null)
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const entryMode = manualEntry ? 'morning' : mode

  useEffect(() => {
    if (proposal) reviewHeading.current?.focus()
  }, [proposal])

  useLayoutEffect(() => {
    const field = noteField.current
    if (!field) return
    field.style.height = 'auto'
    const maxHeight = 240
    field.style.height = `${Math.min(field.scrollHeight, maxHeight)}px`
    field.style.overflowY = field.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }, [note])

  async function createProposal() {
    setWorking(true)
    setMessage('')
    setError('')
    try {
      const result = await propose(entryMode, note)
      if (!result) throw new Error('Couldn’t analyze the note. Try again.')
      setProposal(result)
    } catch (error) {
      setError(formatError(error))
      throw error
    } finally {
      setWorking(false)
    }
  }

  async function applyProposal() {
    if (!proposal) return
    setWorking(true)
    setError('')
    try {
      if (await confirm(proposal.id)) {
        setProposal(undefined)
        setNote('')
        setMessage('Changes saved to Today.')
      }
    } catch (error) {
      setError(formatError(error))
    } finally {
      setWorking(false)
    }
  }

  function handleNoteKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (available && !working && !busy && !proposal && note.trim()) void createProposal()
  }

  return <section className="assistant-card" aria-label="AI entry">
    {!manualEntry && <GlassTabs aria-label="Assistant mode" options={modes} value={mode} size="sm"
      className="planner-tabs" highlightClassName="planner-highlight"
      onValueChange={value => { if (!working && !busy) { setMode(value); setProposal(undefined); setMessage(''); setError('') } }} />}
    <div className="assistant-composer">
      <label className="screen-reader" htmlFor="assistant-note">What do you want to plan or report?</label>
      <textarea ref={noteField} className="composer-input" id="assistant-note" rows={1} maxLength={3000} value={note}
        placeholder={mode === 'morning' || manualEntry ? 'What do you want to get done today?' : 'What did you finish today?'}
        readOnly={working || busy} aria-describedby="assistant-privacy" onKeyDown={handleNoteKeyDown}
        onChange={event => { setNote(event.target.value); setProposal(undefined); setMessage(''); setError('') }} />
      <div className="composer-toolbar">
        <div className="composer-toolbar-start">
          {manualEntry}
          {available && <span className="composer-hint">Enter to organize <span aria-hidden="true">·</span> Shift + Enter for a new line</span>}
        </div>
        {(available || working) && <GlassActionButton material="tinted" className="primary-glass composer-submit"
          aria-label="Analyze note"
          icon={<Sparkles />} pendingLabel="Analyzing…" successLabel="Ready to review" errorLabel="Try again"
          disabled={!working && (busy || !note.trim() || Boolean(proposal))} resetKey={entryMode + note} resetAfter={1600}
          onAction={createProposal}>Organize my day</GlassActionButton>}
      </div>
    </div>
    <div className="composer-footer">
      <div className="composer-feedback">
        <p className="metadata assistant-privacy" id="assistant-privacy">
          {available ? 'Gemini receives your note and today’s task details. Avoid personal or confidential information.' : 'Add a note to capture what you want to work on today.'}
        </p>
        {error && !proposal && <p className="error" role="alert">{error}</p>}
        {message && <p className="metadata" role="status">{message}</p>}
      </div>
    </div>
    {proposal && <div className="proposal-preview">
      <div><h2 ref={reviewHeading} tabIndex={-1}>Review changes</h2><p className="metadata">{proposal.summary}</p></div>
      {proposal.tasks.length > 0 && <div><p className="metadata">Add to Today</p><ul>
        {proposal.tasks.map(task => <li key={task.taskId}>{task.title}<span>{task.estimatedMinutes ? ` · ${task.estimatedMinutes} min` : ''}{task.targetQuantity > 1 ? ` · ${task.targetQuantity} to do` : ''}{task.optional ? ' · optional' : ''}{task.nextStep ? ` · Next: ${task.nextStep}` : ''}</span></li>)}
      </ul></div>}
      {proposal.progress.length > 0 && <div><p className="metadata">Update progress</p><ul>
        {proposal.progress.map(item => <li key={item.taskId}>{plan.tasks.find(task => task.id === item.taskId)?.title ?? 'Task'}<span> → {item.completedQuantity}/{plan.tasks.find(task => task.id === item.taskId)?.targetQuantity} · {item.reason}</span></li>)}
      </ul></div>}
      {proposal.tasks.length === 0 && proposal.progress.length === 0 && <p className="metadata">No task changes suggested. You can add or update tasks manually.</p>}
      {proposal.questions.length > 0 && <div className="proposal-questions"><p className="metadata">Clarify before applying</p><ul>{proposal.questions.map(question => <li key={question}>{question}</li>)}</ul><p className="metadata">Add the missing detail to your note and create a new proposal.</p></div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="proposal-actions">
        <GlassButton className="surface-control" disabled={working} onClick={() => {
          setProposal(undefined)
          setError('')
          noteField.current?.focus()
        }}>Discard</GlassButton>
        <GlassButton material="tinted" className="primary-glass" icon={<Check />} iconPosition="start" disabled={busy || working || proposal.questions.length > 0}
          onClick={() => void applyProposal()}>{working ? 'Saving…' : 'Apply changes'}</GlassButton>
      </div>
    </div>}
  </section>
}
