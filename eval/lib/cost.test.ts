import { describe, it, expect } from 'vitest'
import { Budget, callCost, worstCaseCost } from './cost'

describe('callCost', () => {
  it('prices input and output tokens per model', () => {
    expect(callCost('haiku', { input: 50_000, output: 10_000 })).toBeCloseTo(0.01)
    expect(callCost('sonnet', { input: 1_000_000, output: 1_000_000 })).toBeCloseTo(12)
  })

  it('charges cache writes at 1.25x and reads at 0.1x of input', () => {
    expect(callCost('sonnet', { input: 0, output: 0, cacheWrite: 1_000_000, cacheRead: 1_000_000 })).toBeCloseTo(2.7)
  })

  it('uses the higher Haiku price for prompts over 100K tokens', () => {
    expect(callCost('haiku', { input: 200_000, output: 0 })).toBeCloseTo(0.1)
  })
})

describe('worstCaseCost', () => {
  it('assumes about 3 characters per token and a full max_tokens reply', () => {
    expect(worstCaseCost('sonnet', 3_000, 1000)).toBeCloseTo((1000 * 2 + 1000 * 10) / 1e6)
  })
})

describe('Budget', () => {
  it('refuses a call that could take spend past the cap', () => {
    const b = new Budget(0.05)
    expect(b.allows(0.03)).toBe(true)
    b.spend(0.03)
    expect(b.allows(0.03)).toBe(false)
    expect(b.allows(0.02)).toBe(true)
    expect(b.spent).toBeCloseTo(0.03)
  })
})
