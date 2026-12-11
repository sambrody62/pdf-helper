import type Anthropic from '@anthropic-ai/sdk'
import type { AiField } from '../../src/features/ai/describeFields'
import { readFillAnswer, type FillAnswer } from '../../src/shared/aiFillAnswer'
import { buildFillRequest } from '../../src/shared/aiFillPrompt'
import { askModel, MAX_TOKENS, type CallResult, type Effort } from './call'
import type { EvalCase } from './cases'
import { worstCaseCost, type Budget, type ModelKey } from './cost'

export const MAIN_VARIANTS = ['haiku', 'sonnet', 'cascade'] as const
export const LOW_VARIANTS = ['haiku-low', 'sonnet-low'] as const
export type Variant = (typeof MAIN_VARIANTS)[number] | (typeof LOW_VARIANTS)[number]

/** One model call as recorded in the results. */
export interface CallLog extends Omit<CallResult, 'answer'> { model: ModelKey; effort: Effort; fields: number; raw: unknown }

export interface VariantRun extends FillAnswer {
  calls: CallLog[]
  cost: number
  seconds: number
  /** Why the variant gave no (or partial) answers. */
  error?: string
  /** The budget would not allow the call. */
  skipped?: boolean
}

export interface RunContext {
  client: Anthropic
  budget: Budget
  /** Haiku answers at default effort, reused by the cascade. */
  haikuRuns: Map<string, VariantRun>
}

const SINGLE: Record<Exclude<Variant, 'cascade'>, [ModelKey, Effort]> = {
  haiku: ['haiku', 'medium'],
  sonnet: ['sonnet', 'high'],
  'haiku-low': ['haiku', 'low'],
  'sonnet-low': ['sonnet', 'low'],
}

const EMPTY: VariantRun = { values: {}, unsure: [], calls: [], cost: 0, seconds: 0 }

async function single(ctx: RunContext, c: EvalCase, fields: AiField[], model: ModelKey, effort: Effort): Promise<VariantRun> {
  const req = buildFillRequest({ fields, details: c.details, documents: c.documents })
  const chars = req.system.length + req.user.length + JSON.stringify(req.schema).length
  if (!ctx.budget.allows(worstCaseCost(model, chars, MAX_TOKENS))) return { ...EMPTY, skipped: true, error: 'budget' }
  const call = await askModel(ctx.client, model, effort, req)
  ctx.budget.spend(call.cost)
  const { answer, ...rest } = call
  const log: CallLog = { ...rest, model, effort, fields: fields.length, raw: answer }
  return { ...readFillAnswer(answer, fields), calls: [log], cost: call.cost, seconds: call.seconds, error: call.error }
}

/** Haiku first; the boxes Haiku says it is unsure of go to Sonnet in one follow-up call. */
async function cascade(ctx: RunContext, c: EvalCase, fields: AiField[]): Promise<VariantRun> {
  const first = ctx.haikuRuns.get(c.id) ?? (await single(ctx, c, fields, 'haiku', 'medium'))
  if (first.skipped) return first
  const unsure = fields.filter(f => first.unsure.includes(f.name))
  if (!unsure.length) return first
  const second = await single(ctx, c, unsure, 'sonnet', 'high')
  const values = { ...first.values }
  if (!second.skipped && !second.error) {
    for (const f of unsure) delete values[f.name]
    Object.assign(values, second.values)
  }
  return {
    values,
    unsure: second.skipped || second.error ? first.unsure : second.unsure,
    calls: [...first.calls, ...second.calls],
    cost: first.cost + second.cost,
    seconds: first.seconds + second.seconds,
    error: second.skipped ? 'budget: Sonnet follow-up skipped' : (second.error ?? first.error),
    skipped: second.skipped,
  }
}

export async function runVariant(ctx: RunContext, v: Variant, c: EvalCase, fields: AiField[]): Promise<VariantRun> {
  if (v === 'cascade') return cascade(ctx, c, fields)
  const [model, effort] = SINGLE[v]
  const run = await single(ctx, c, fields, model, effort)
  if (v === 'haiku' && !run.skipped) ctx.haikuRuns.set(c.id, run)
  return run
}
