import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import type { DailyPlan } from '../shared/plan.ts'
import { activityDays, shiftDate } from '../shared/progress.ts'
import type { ActivityProgress } from '../shared/progress.ts'
import { formatError, request } from './api.ts'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const monthName = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' })
const dayLabel = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

export function useProgress(plan: DailyPlan | null | undefined, end?: string) {
  const [result, setResult] = useState<{ report?: ActivityProgress; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  const retry = () => { setResult(undefined); setAttempt(value => value + 1) }

  useEffect(() => {
    if (!plan) return
    const controller = new AbortController()
    const query = new URLSearchParams({ range: 'activity' })
    if (end) query.set('end', end)
    request(`progress?${query}`, undefined, controller.signal)
      .then(response => response.json() as Promise<ActivityProgress>)
      .then(report => { if (!controller.signal.aborted) setResult({ report }) })
      .catch(error => { if (!controller.signal.aborted) setResult({ error: formatError(error) }) })
    return () => controller.abort()
  }, [plan, end, attempt])

  return { ...result, retry }
}

type ProgressResult = ReturnType<typeof useProgress>

export function Progress({ plan, current }: { plan: DailyPlan; current: ProgressResult }) {
  const [end, setEnd] = useState<string>()
  const [selected, select] = useState<string>()
  const historical = useProgress(end ? plan : null, end)
  const result = end ? historical : current
  const report = result.report?.end === (end ?? plan.localDate) ? result.report : undefined
  const days = report?.days ?? []
  const day = days.find(item => item.date === selected) ?? days.at(-1)
  const total = days.reduce((sum, item) => sum + item.outcomes.length, 0)
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0
  const columns = Math.ceil((days.length + offset) / 7)
  const focusGroup = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const dayIndex = day ? days.indexOf(day) : -1
  const months = new Map<number, string>()
  days.forEach(({ date }, index) => {
    if (index === 0 || date.endsWith('-01')) {
      months.set(Math.floor((index + offset) / 7), monthName.format(new Date(date)))
    }
  })

  useEffect(() => {
    const container = scroller.current
    const cell = focusGroup.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (!container || !cell) return
    function revealCell(container: HTMLDivElement, cell: HTMLButtonElement) {
      const bounds = container.getBoundingClientRect()
      const target = cell.getBoundingClientRect()
      if (target.left < bounds.left + 4 || target.right > bounds.right - 4) {
        container.scrollLeft += target.left - bounds.left - (container.clientWidth - target.width) / 2
      }
    }
    revealCell(container, cell)
    const resize = new ResizeObserver(() => revealCell(container, cell))
    resize.observe(container)
    return () => resize.disconnect()
  }, [day?.date, report])

  function navigate(date?: string) {
    setEnd(date)
    select(undefined)
  }

  function moveSelection(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key]
    if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? days.length - 1
      : Math.max(0, Math.min(days.length - 1, index + (offset ?? 0)))
    focusGroup.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
    select(days[next].date)
  }

  return <main className="page progress-page view-panel">
    <header className="day-heading"><h1>Progress</h1></header>
    {!report ? <div className="planner-panel progress-loading">
      {result.error ? <><p className="error" role="alert">{result.error}</p><GlassButton onClick={result.retry}>Retry</GlassButton></>
        : <p className="metadata" role="status">Loading progress…</p>}
    </div> : <>
      <dl className="progress-metrics planner-panel">
        <div><dt>Tasks completed</dt><dd>{report.completedTasks}<span>In this range</span></dd></div>
        <div><dt>Completion rate</dt><dd>{total ? `${Math.round(report.completedTasks / total * 100)}%` : '—'}<span>In this range</span></dd></div>
        <div><dt>Longest streak</dt><dd>{dayLabel(report.longestStreak)}<span>All time</span></dd></div>
        <div><dt>Current streak</dt><dd>{dayLabel(report.currentStreak)}<span>As of today</span></dd></div>
      </dl>
      <div className="progress-grid">
        <section className="activity planner-panel" aria-labelledby="chart-heading">
          <div className="section-heading">
            <div><h2 id="chart-heading">Activity</h2>
              <p className="metadata">{shortDate.format(new Date(days[0].date))} – {shortDate.format(new Date(report.end))}</p></div>
            <div className="week-controls">
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Earlier activity" disabled={!report.hasEarlier}
                onClick={() => navigate(shiftDate(report.end, -activityDays))}><ArrowLeft /></GlassButton>
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Later activity" disabled={!end}
                onClick={() => { const next = shiftDate(report.end, activityDays); navigate(next < report.today ? next : undefined) }}><ArrowRight /></GlassButton>
            </div>
          </div>
          <div className="activity-scroll" ref={scroller}>
            <div className="activity-layout">
              <div className="activity-weekdays metadata" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div>
              <div className="activity-calendar" style={{ gridTemplateColumns: `repeat(${columns}, minmax(13px, 1fr))` }}>
                {Array.from(months, ([column, label]) =>
                  <span className="activity-month metadata" key={column} style={{ gridColumn: column + 1 }}>{label}</span>)}
                <div ref={focusGroup} className="activity-dates" role="group" aria-label="Daily activity. Use arrow keys to select a date.">
                  {days.map((item, index) => {
                    const cell = index + offset
                    const label = `${fullDate.format(new Date(item.date))}, ${item.completed} of ${item.outcomes.length} complete`
                    return <button key={item.date} type="button" className="activity-day"
                      style={{ gridColumn: Math.floor(cell / 7) + 1, gridRow: cell % 7 + 2 }}
                      data-level={Math.min(item.completed, 4)} title={label} aria-label={label}
                      aria-pressed={day?.date === item.date} tabIndex={day?.date === item.date ? 0 : -1}
                      onKeyDown={event => moveSelection(event, index)} onClick={() => select(item.date)} />
                  })}
                </div>
              </div>
            </div>
          </div>
          <div className="activity-legend metadata" aria-label="Darker blue means more completed tasks">
            Less{[0, 1, 2, 3, 4].map(level => <span key={level} className="activity-day" data-level={level} aria-hidden="true" />)}More
          </div>
        </section>
        {day && <section className="day-outcomes planner-panel" aria-labelledby="outcomes-heading">
          <div className="outcomes-header">
            <h2 id="outcomes-heading" aria-live="polite">{fullDate.format(new Date(day.date))}</h2>
            <div className="week-controls">
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Previous day" disabled={dayIndex <= 0}
                onClick={() => select(days[dayIndex - 1].date)}><ArrowLeft /></GlassButton>
              <GlassButton className="surface-control week-arrow" size="sm" aria-label="Next day" disabled={dayIndex >= days.length - 1}
                onClick={() => select(days[dayIndex + 1].date)}><ArrowRight /></GlassButton>
            </div>
          </div>
          <p className="metadata">{day.completed} of {day.outcomes.length} complete</p>
          {day.goal && <p className="goal-outcome metadata">
            {day.goalMet && <Check size={16} />} Goal {day.goalMet ? 'met' : 'incomplete'} · {day.goal.title} {day.goal.amount}/{day.goal.target}
          </p>}
          {day.outcomes.length === 0 ? <p className="metadata outcomes-empty">No tasks recorded for this day.</p>
            : <ul className="outcomes">{day.outcomes.map(task => {
              const done = task.completedQuantity >= task.targetQuantity
              return <li key={task.id}>
                <span className="outcome-check" data-done={done} aria-hidden="true">{done && <Check size={12} />}</span>
                <div><strong>{task.title}</strong>
                  {task.optional && <span className="metadata">Optional</span>}
                  {task.nextStep && <p className="metadata">{task.nextStep}</p>}</div>
                <span className="metadata">{task.targetQuantity > 1 ? `${task.completedQuantity}/${task.targetQuantity}` : done ? 'Done' : 'Pending'}</span>
              </li>
            })}</ul>}
        </section>}
      </div>
    </>}
  </main>
}
