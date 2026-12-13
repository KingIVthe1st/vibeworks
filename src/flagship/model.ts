export interface Policy {
  limit: number
  spending: boolean
  email: boolean
  publish: boolean
}
export type Task = { title: string } & (
  { kind: 'routine' | 'email' | 'publish' | 'export' } | { kind: 'purchase'; amount: number }
)
export function evaluate(task: Task, policy: Policy) {
  switch (task.kind) {
    case 'export':
      return { status: 'blocked', reason: 'Client data cannot leave the approved workspace.' } as const
    case 'purchase':
      if (policy.spending && task.amount > policy.limit)
        return {
          status: 'review',
          reason: `The $${task.amount} purchase exceeds your $${policy.limit} limit.`,
        } as const
      break
    case 'email':
      if (policy.email)
        return { status: 'review', reason: 'Your policy requires approval for client emails.' } as const
      break
    case 'publish':
      if (policy.publish)
        return { status: 'review', reason: 'Review the post before it goes public.' } as const
  }
  return { status: 'auto', reason: 'Allowed by the current rules.' } as const
}

export function estimate(hours: number, modules: number) {
  const percent = 30 + (modules - 1) * 10
  const weekly = (hours * percent) / 100
  return { percent, weekly, fourWeeks: +(weekly * 4).toFixed(1) }
}
