import { describe, expect, it } from 'vitest'
import { evaluate, estimate } from '../src/flagship/model'

const policy = { limit: 250, spending: true, email: true, publish: true }

describe('Chairman Rule simulation', () => {
  it.each([
    [249, 'auto'],
    [250, 'auto'],
    [251, 'review'],
  ] as const)('evaluates a $%i purchase', (amount, status) => {
    expect(evaluate({ kind: 'purchase', title: 'Ad placement', amount }, policy).status).toBe(status)
  })
  it('keeps the email and publishing gates independent', () => {
    const settings = { ...policy, email: false }
    expect(evaluate({ kind: 'email', title: 'Client update' }, settings).status).toBe('auto')
    expect(evaluate({ kind: 'publish', title: 'Announcement' }, settings).status).toBe('review')
  })
  it('always blocks an export to personal storage', () => {
    const relaxed = { limit: 1000, spending: false, email: false, publish: false }
    expect(evaluate({ kind: 'export', title: 'Personal drive' }, relaxed).status).toBe('blocked')
  })
})

describe('blueprint illustration', () => {
  it('shows consistent estimates as modules are added', () => {
    expect(estimate(20, 1)).toEqual({ percent: 30, weekly: 6, fourWeeks: 24 })
    expect(estimate(12, 4)).toEqual({ percent: 60, weekly: 7.2, fourWeeks: 28.8 })
  })
})
