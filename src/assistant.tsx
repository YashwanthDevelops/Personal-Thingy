import { useEffect, useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import type { PlannerProposal } from '../shared/proposals.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { request } from './api.ts'

interface AssistantProps {
  plan: DailyPlan
  propose: (mode: 'morning' | 'recap', note: string) => Promise<PlannerProposal | undefined>
  confirm: (proposalId: string) => Promise<boolean>
}

export function Assistant({ plan, propose, confirm }: AssistantProps) {
  const [mode, setMode] = useState<'morning' | 'recap'>('morning')
  const [note, setNote] = useState('')
  const [proposal, setProposal] = useState<PlannerProposal>()
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    void request('ai/status').then(async response => {
      const status = await response.json() as { enabled: boolean }
      setAvailable(status.enabled)
    }).catch(() => setAvailable(false))
  }, [])

  async function createProposal() {
    setWorking(true)
    setMessage('')
    const result = await propose(mode, note)
    if (result) {
      setProposal(result)
      setMessage('Review the suggested changes before applying them.')
    }
    setWorking(false)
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

  return <section className="surface assistant-card" aria-labelledby="assistant-heading">
    <div className="assistant-heading">
      <span className="assistant-icon"><Sparkles size={18} /></span>
      <div><h2 id="assistant-heading">Plan with a note</h2><p className="metadata">Turn a quick thought into a reviewable plan.</p></div>
    </div>
    <div className="assistant-mode" role="group" aria-label="Assistant mode">
      <button type="button" aria-pressed={mode === 'morning'} onClick={() => { setMode('morning'); setProposal(undefined) }}>Morning plan</button>
      <button type="button" aria-pressed={mode === 'recap'} onClick={() => { setMode('recap'); setProposal(undefined) }}>Evening recap</button>
    </div>
    <label className="screen-reader" htmlFor="assistant-note">What do you want to plan or report?</label>
    <textarea id="assistant-note" rows={3} maxLength={3000} value={note}
      placeholder={mode === 'morning' ? 'For example: Two LeetCode problems, an hour of placement study, and post on X.' : 'For example: I solved one problem today and finished the X post.'}
      disabled={working} onChange={event => { setNote(event.target.value); setProposal(undefined) }} />
    <p className="metadata assistant-privacy">{available
      ? 'Your note and today’s task details will be sent to Gemini. Free-tier prompts may be used to improve Google products. Avoid sensitive details.'
      : 'Gemini is disabled until its terms are confirmed for this personal-use app. You can continue planning manually.'}</p>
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
        <GlassButton material="tinted" className="primary-glass" icon={<Check />} iconPosition="start" disabled={working || proposal.questions.length > 0}
          onClick={() => void applyProposal()}>{working ? 'Saving…' : 'Apply reviewed changes'}</GlassButton>
      </div>
    </div>}
    {!proposal && <GlassButton material="tinted" className="primary-glass" icon={<Sparkles />} iconPosition="start" disabled={!available || working || note.trim().length === 0}
      onClick={() => void createProposal()}>{working ? 'Preparing…' : available ? 'Create proposal' : 'Gemini disabled'}</GlassButton>}
  </section>
}
