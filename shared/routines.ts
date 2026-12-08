import type { TaskDetails } from './plan.ts'

export interface Routine extends Pick<TaskDetails, 'title' | 'estimatedMinutes' | 'targetQuantity' | 'optional'> {
  id: string
  schedule: 'daily' | 'weekdays'
  kind: 'task' | 'instagram'
  enabled: boolean
}

export const starterRoutines: (Pick<Routine, 'title'> & Partial<Routine>)[] = [
  { title: 'LeetCode', targetQuantity: 2, estimatedMinutes: 50 },
  { title: 'Placement prep', estimatedMinutes: 30 },
  { title: 'Aptitude practice', estimatedMinutes: 20 },
  { title: 'Open-source project', estimatedMinutes: 30 },
  { title: 'Personal project', estimatedMinutes: 30 },
  { title: 'Post on X', estimatedMinutes: 10 },
  { title: 'Post on LinkedIn', estimatedMinutes: 15 },
  { title: 'Instagram', kind: 'instagram', estimatedMinutes: 25 },
  { title: 'Research paper', estimatedMinutes: 20, optional: true },
]
