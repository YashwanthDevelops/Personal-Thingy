export interface TaskDetails {
  title: string
  estimatedMinutes: number | null
  targetQuantity: number
  nextStep: string | null
  optional: boolean
}

export interface Task extends TaskDetails {
  id: string
  position: number
  completedQuantity: number
  status: 'pending' | 'done'
  revision: number
}

export interface DailyPlan {
  id: string
  localDate: string
  availableMinutes: number | null
  commitment: string | null
  commitmentTarget: number | null
  accepted: boolean
  tasks: Task[]
}

export const taskTitleLimit = 160
export const nextStepLimit = 500
export const minutesLimit = 1440
export const quantityLimit = 999

export function planTime(tasks: Task[]) {
  let planned = 0
  let optional = 0
  let unestimated = 0
  for (const task of tasks) {
    planned += task.estimatedMinutes ?? 0
    if (task.optional) optional += task.estimatedMinutes ?? 0
    if (task.estimatedMinutes === null) unestimated += 1
  }
  return { planned, optional, unestimated }
}
