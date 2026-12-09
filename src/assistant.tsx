import { useState } from 'react'
import type { ReactNode } from 'react'
import { Check, Sparkles } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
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
  const entryMode = manualEntry ? 'morning' : mode
  async function createProposal() {
    setWorking(true)
    setMessage('')
    try {
      const result = await propose(entryMode, note)
      if (!result) throw new Error('No proposal returned')
      setProposal(result)
      setMessage('Review the suggested changes before applying them.')
    } finally {
      setWorking(false)
    }
  }

  async function applyProposal() {
    if (!proposal) return
    setWorking(true)
    const success = await confirm(proposal.id)
    if (success) {
      setProposal(undefined)
      setNote('')
      setMessage('Reviewed changes saved to Today.')
    }
    setWorking(false)
  }

  return <section className="assistant-card" aria-label="AI entry">
    {!manualEntry && <GlassTabs aria-label="Assistant mode" options={modes} value={mode} size="sm"
      className="planner-tabs" highlightClassName="planner-highlight"
      onValueChange={value => { if (!working && !busy) { setMode(value); setProposal(undefined); setMessage('') } }} />}
    <div className="composer-row">
      <label className="screen-reader" htmlFor="assistant-note">What do you want to plan or report?</label>
      <textarea id="assistant-note" rows={2} maxLength={3000} value={note}
        placeholder={mode === 'morning' || manualEntry ? 'What do you want to get done today?' : 'What did you finish today?'}
        readOnly={working || busy} onChange={event => { setNote(event.target.value); setProposal(undefined); setMessage('') }} />
      {manualEntry}
    </div>
    <div className="composer-footer">
      <p className="metadata assistant-privacy">{available
        ? 'Gemini receives your note and today’s task details. Avoid personal or confidential information.'
        : available === false ? 'Gemini is off. Use Manual entry to add a task.' : 'Checking Gemini availability…'}</p>
      {(available || working) && <GlassActionButton material="tinted" className="primary-glass"
        aria-label="Analyze note"
        icon={<Sparkles />} pendingLabel="Analyzing…" successLabel="Ready to review" errorLabel="Try again"
        disabled={!working && (busy || !note.trim() || Boolean(proposal))} resetKey={entryMode + note} resetAfter={1600}
        onAction={createProposal}>Analyze note</GlassActionButton>}
    </div>
    {message && <p className="metadata" role="status">{message}</p>}
    {proposal && <div className="proposal-preview">
      <h3>{proposal.summary}</h3>
      {proposal.tasks.length > 0 && <div><p className="metadata">Add to Today</p><ul>
        {proposal.tasks.map(task => <li key={task.taskId}>{task.title}<span>{task.estimatedMinutes ? ` · ${task.estimatedMinutes} min` : ''}{task.targetQuantity > 1 ? ` · ${task.targetQuantity} to do` : ''}{task.optional ? ' · optional' : ''}{task.nextStep ? ` · Next: ${task.nextStep}` : ''}</span></li>)}
      </ul></div>}
      {proposal.progress.length > 0 && <div><p className="metadata">Update progress</p><ul>
        {proposal.progress.map(item => <li key={item.taskId}>{plan.tasks.find(task => task.id === item.taskId)?.title ?? 'Task'}<span> → {item.completedQuantity}/{plan.tasks.find(task => task.id === item.taskId)?.targetQuantity} · {item.reason}</span></li>)}
      </ul></div>}
      {proposal.tasks.length === 0 && proposal.progress.length === 0 && <p className="metadata">No task changes suggested. You can add or update tasks manually.</p>}
      {proposal.questions.length > 0 && <div className="proposal-questions"><p className="metadata">Clarify before applying</p><ul>{proposal.questions.map(question => <li key={question}>{question}</li>)}</ul><p className="metadata">Add the missing detail to your note and create a new proposal.</p></div>}
      <div className="proposal-actions">
        <GlassButton className="surface-control" disabled={working} onClick={() => setProposal(undefined)}>Discard</GlassButton>
        <GlassButton material="tinted" className="primary-glass" icon={<Check />} iconPosition="start" disabled={busy || working || proposal.questions.length > 0}
          onClick={() => void applyProposal()}>{working ? 'Saving…' : 'Apply reviewed changes'}</GlassButton>
      </div>
    </div>}
  </section>
}
