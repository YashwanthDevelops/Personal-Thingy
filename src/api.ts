import type { DailyPlan } from '../shared/plan.ts'

export class ApiError extends Error {
  status: number
  plan?: DailyPlan

  constructor(message: string, status: number, plan?: DailyPlan) {
    super(message)
    this.status = status
    this.plan = plan
  }
}

export async function request(path: string, body?: object, signal?: AbortSignal) {
  const response = await fetch(`/api/${path}`, {
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new ApiError(details?.error ?? 'Couldn’t reach the planner. Try again.', response.status, details?.plan)
  }
  return response
}

export function formatError(error: unknown) {
  return error instanceof ApiError ? error.message : 'Couldn’t reach the planner. Try again.'
}
