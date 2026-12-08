import { z } from 'zod'
import { minutesLimit, nextStepLimit, quantityLimit, taskTitleLimit } from '../shared/plan.ts'

export const uuid = z.uuidv4()
const revision = z.int().min(1)
export const taskDetails = z.object({
  title: z.string().trim().min(1).max(taskTitleLimit),
  estimatedMinutes: z.int().min(1).max(minutesLimit).nullable(),
  targetQuantity: z.int().min(1).max(quantityLimit),
  nextStep: z.string().trim().max(nextStepLimit).nullable().transform(value => value || null),
  optional: z.boolean(),
})

export const taskCreation = taskDetails.extend({
  planId: uuid,
  taskId: uuid,
  estimatedMinutes: taskDetails.shape.estimatedMinutes.default(null),
  targetQuantity: taskDetails.shape.targetQuantity.default(1),
  nextStep: taskDetails.shape.nextStep.default(null),
  optional: taskDetails.shape.optional.default(false),
})

export const changeSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('availability'), minutes: z.int().min(0).max(minutesLimit).nullable() }),
  z.object({ action: z.literal('accept'), accepted: z.boolean() }),
  z.object({ action: z.literal('commitment'), id: uuid.nullable() }),
  z.object({ action: z.literal('details'), id: uuid, revision, details: taskDetails }),
  z.object({ action: z.literal('progress'), id: uuid, revision, amount: z.int().min(0).max(quantityLimit) }),
  z.object({ action: z.literal('move'), id: uuid, neighborId: uuid, direction: z.enum(['up', 'down']) }),
  z.object({ action: z.literal('delete'), id: uuid, revision }),
  z.object({ action: z.literal('restore'), id: uuid, revision }),
])

export type PlanChange = z.infer<typeof changeSchema>

export const routineSchema = taskDetails.omit({ nextStep: true }).extend({
  id: uuid,
  schedule: z.enum(['daily', 'weekdays']),
  kind: z.enum(['task', 'instagram']),
  enabled: z.boolean(),
}).refine(routine => routine.kind !== 'instagram' || routine.targetQuantity === 1, {
  message: 'Instagram has one step per day.',
})
