export interface FocusTimerSession {
  totalMs: number
  remainingMs: number
  deadline: number | null
  task: string
  taskId: string | null
}

export interface FocusTimerSnapshot {
  session: FocusTimerSession | null
  updatedAt: number
}
