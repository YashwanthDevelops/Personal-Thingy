export function shiftDate(date: string, days: number) {
  const shifted = new Date(date)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}

export interface Outcome {
  id: string
  title: string
  targetQuantity: number
  completedQuantity: number
  optional: boolean
  nextStep: string | null
}

export interface ProgressDay {
  date: string
  outcomes: Outcome[]
  completed: number
  goal: { title: string; target: number; amount: number } | null
  goalMet: boolean
}

export interface WeeklyProgress {
  today: string
  end: string
  days: ProgressDay[]
  currentStreak: number
  goalsMet: number
  completedTasks: number
  hasEarlier: boolean
}

export interface ActivityProgress extends WeeklyProgress {
  longestStreak: number
}

export const activityDays = 26 * 7
