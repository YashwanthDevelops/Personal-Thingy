export interface Task {
  id: string
  title: string
  position: number
  estimatedMinutes: number | null
  targetQuantity: number
  completedQuantity: number
  status: 'pending' | 'done'
  nextStep: string | null
  revision: number
}

export interface DailyPlan {
  id: string
  localDate: string
  availableMinutes: number | null
  commitment: string | null
  tasks: Task[]
}

export const taskTitleLimit = 160
