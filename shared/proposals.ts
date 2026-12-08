import type { TaskDetails } from './plan.ts'

export interface ProposedTask extends TaskDetails {
  taskId: string
}

export interface ProposedProgress {
  taskId: string
  completedQuantity: number
  reason: string
  revision: number
}

export interface PlannerProposal {
  id: string
  mode: 'morning' | 'recap'
  summary: string
  tasks: ProposedTask[]
  progress: ProposedProgress[]
  questions: string[]
}
