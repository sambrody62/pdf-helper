export type ModelKey = 'haiku' | 'sonnet'

export const MODELS: Record<ModelKey, { id: string; inPerM: number; outPerM: number }> = {
  haiku: { id: 'claude-haiku-5-5', inPerM: 0.1, outPerM: 0.5 },
  sonnet: { id: 'claude-sonnet-5-5', inPerM: 2, outPerM: 10 },
}

/** Haiku 5.5 costs more once a prompt passes 100K tokens. */
const HAIKU_LONG = { limit: 100_000, inPerM: 0.5, outPerM: 2.5 }

/** Token counts from one call. `output` includes thinking. */
export interface Tokens { input: number; output: number; cacheWrite?: number; cacheRead?: number }

export function callCost(model: ModelKey, t: Tokens): number {
  const write = t.cacheWrite ?? 0
  const read = t.cacheRead ?? 0
  let { inPerM, outPerM } = MODELS[model]
  if (model === 'haiku' && t.input + write + read > HAIKU_LONG.limit) ({ inPerM, outPerM } = HAIKU_LONG)
  return (t.input * inPerM + write * inPerM * 1.25 + read * inPerM * 0.1 + t.output * outPerM) / 1e6
}

/** The most one call could cost: ~3 characters per token in, a full max_tokens reply out. */
export function worstCaseCost(model: ModelKey, promptChars: number, maxTokens: number): number {
  return callCost(model, { input: Math.ceil(promptChars / 3), output: maxTokens })
}

/** A hard spending cap for the whole run. */
export class Budget {
  spent = 0
  readonly cap: number
  constructor(cap: number) {
    this.cap = cap
  }
  allows(worstCase: number): boolean {
    return this.spent + worstCase <= this.cap
  }
  spend(dollars: number) {
    this.spent += dollars
  }
}
