import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowLeft, ArrowRight, Check, Flame } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import { shiftDate } from '../shared/progress.ts'
import type { WeeklyProgress } from '../shared/progress.ts'
import { formatError, request } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'

const shortDay = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' })

export function useWeeklyProgress(plan: DailyPlan | null | undefined, end?: string) {
  const [result, setResult] = useState<{ week?: WeeklyProgress; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  const retry = () => { setResult(undefined); setAttempt(value => value + 1) }
  useEffect(() => {
    if (!plan) return
    const controller = new AbortController()
    const query = end ? `?end=${encodeURIComponent(end)}` : ''
    request(`progress${query}`, undefined, controller.signal).then(response => response.json() as Promise<WeeklyProgress>)
      .then(week => { if (!controller.signal.aborted) setResult({ week }) })
      .catch(error => { if (!controller.signal.aborted) setResult({ error: formatError(error) }) })
    return () => controller.abort()
  }, [plan, end, attempt])
  return { ...result, retry }
}

type WeeklyResult = ReturnType<typeof useWeeklyProgress>

export function WeeklySnapshot({ report, open }: { report: WeeklyResult; open: () => void }) {
  return <section className="surface snapshot" aria-labelledby="snapshot-heading">
    <div className="snapshot-heading">
      <h2 id="snapshot-heading">Last 7 days</h2>
      <button type="button" className="icon-button" aria-label="Open Progress" onClick={open}><ArrowDownRight size={18} /></button>
    </div>
    {report.week ? <>
      <p className="snapshot-count"><strong>{report.week.goalsMet}/7</strong> goal days</p>
      <div className="snapshot-days" aria-hidden="true">
        {report.week.days.map(day => <span key={day.date} data-met={day.goalMet} />)}
      </div>
      <p className="metadata"><Flame size={15} /> {report.week.currentStreak}-day streak</p>
    </> : <p className="metadata">{report.error ?? 'Loading progress…'}</p>}
  </section>
}

export function Progress({ plan, current }: { plan: DailyPlan; current: WeeklyResult }) {
  const [end, setEnd] = useState<string>()
  const [selected, select] = useState<string>()
  const history = useWeeklyProgress(end ? plan : null, end)
  const report = end ? history : current
  const week = end && report.week?.end !== end ? undefined : report.week
  const day = week?.days.find(item => item.date === selected) ?? week?.days.at(-1)
  const peak = Math.max(1, ...(week?.days.map(item => item.completed) ?? []))

  function navigate(date?: string) {
    setEnd(date)
    select(undefined)
  }

  return <main className="page">
    <header className="day-heading"><p className="date">Daily outcomes</p><h1>Progress</h1></header>
    {!week ? <div className="surface progress-loading">
      {report.error ? <><p className="error" role="alert">{report.error}</p><button className="quiet-button" onClick={report.retry}>Retry</button></>
        : <p className="metadata" role="status">Loading progress…</p>}
    </div> : <>
      <dl className="progress-metrics">
        <div className="surface"><dt>Tasks completed</dt><dd>{week.completedTasks}</dd></div>
        <div className="surface"><dt>Goal days in view</dt><dd>{week.goalsMet}<span> / 7</span></dd></div>
        <div className="surface"><dt>Current streak</dt><dd>{week.currentStreak}<span> {week.currentStreak === 1 ? 'day' : 'days'}</span></dd></div>
      </dl>
      <div className="progress-grid">
        <section className="surface progress-panel" aria-labelledby="chart-heading">
          <div className="section-heading">
            <div><h2 id="chart-heading">Tasks completed</h2>
              <p className="metadata">{shortDate.format(new Date(week.days[0].date))} – {shortDate.format(new Date(week.end))}</p></div>
            <div className="week-controls">
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Previous week" disabled={!week.hasEarlier}
                onClick={() => navigate(shiftDate(week.end, -7))}><ArrowLeft /></GlassButton>
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Next week" disabled={!end}
                onClick={() => { const next = shiftDate(week.end, 7); navigate(next < week.today ? next : undefined) }}><ArrowRight /></GlassButton>
            </div>
          </div>
          <div className="week-chart" role="group" aria-label="Select a day to show outcomes">
            {week.days.map(item => <button type="button" key={item.date} className="day-bar" aria-pressed={item.date === day?.date}
              aria-label={`${fullDate.format(new Date(item.date))}, ${item.completed} tasks completed`} onClick={() => select(item.date)}>
              <span className="bar-well" aria-hidden="true">
                <span className="bar-fill" style={{ height: `${item.completed / peak * 100}%` }} />
              </span>
              <strong aria-hidden="true">{item.completed}</strong>
              <span aria-hidden="true">{shortDay.format(new Date(item.date))}</span>
            </button>)}
          </div>
        </section>
        {day && <section className="surface progress-panel" aria-labelledby="outcomes-heading">
          <h2 id="outcomes-heading">{fullDate.format(new Date(day.date))}</h2>
          {day.goal && <p className="goal-outcome metadata">
            {day.goalMet && <Check size={16} />} Goal {day.goalMet ? 'met' : 'incomplete'} · {day.goal.title} {day.goal.amount}/{day.goal.target}
          </p>}
          {day.outcomes.length === 0 ? <p className="metadata outcomes-empty">No tasks recorded for this day.</p>
            : <ul className="outcomes">{day.outcomes.map(task => <li key={task.id}>
              <div><strong>{task.title}</strong>
                {task.optional && <span className="metadata">Optional</span>}
                {task.nextStep && <p className="metadata">{task.nextStep}</p>}</div>
              <span className={task.completedQuantity >= task.targetQuantity ? 'outcome-done' : 'metadata'}>
                {task.targetQuantity > 1 ? `${task.completedQuantity}/${task.targetQuantity}` : task.completedQuantity ? 'Done' : 'Pending'}
              </span>
            </li>)}</ul>}
        </section>}
      </div>
    </>}
  </main>
}
