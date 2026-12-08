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

const genericTaskWords = new Set(['a', 'an', 'and', 'do', 'for', 'finish', 'on', 'practice', 'the', 'to', 'work'])

export function sameTaskTitle(left: string, right: string) {
  const words = (value: string) => value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)
    ?.filter(word => !genericTaskWords.has(word)) ?? []
  const first = new Set(words(left))
  const second = new Set(words(right))
  if (first.size === 0 || second.size === 0) return false
  let overlap = 0
  for (const word of first) if (second.has(word)) overlap += 1
  const shorter = Math.min(first.size, second.size)
  return shorter === 1 ? overlap === 1 && first.size === second.size : overlap / shorter >= 0.66
}
