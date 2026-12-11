import type Anthropic from '@anthropic-ai/sdk'
import type { AiField } from '../../src/features/ai/describeFields'
import { readFillAnswer, type FillAnswer } from '../../src/shared/aiFillAnswer'
import { buildFillRequest, type FillRequest } from '../../src/shared/aiFillPrompt'
import { buildServiceFillRequest } from '../../src/shared/aiServiceFill'
import { askModel, MAX_TOKENS, type CallResult, type Effort } from './call'
import type { EvalCase } from './cases'
import { worstCaseCost, type Budget, type ModelKey } from './cost'
import { reviewRequest } from './review'
import { documentsAsFacts } from './serviceInput'

export const MAIN_VARIANTS = ['haiku', 'sonnet', 'cascade', 'service'] as const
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

const SINGLE: Record<Exclude<Variant, 'cascade' | 'service'>, [ModelKey, Effort]> = {
  haiku: ['haiku', 'medium'],
  sonnet: ['sonnet', 'high'],
  'haiku-low': ['haiku', 'low'],
  'sonnet-low': ['sonnet', 'low'],
}

const EMPTY: VariantRun = { values: {}, unsure: [], calls: [], cost: 0, seconds: 0 }

async function ask(ctx: RunContext, req: FillRequest, fields: AiField[], model: ModelKey, effort: Effort): Promise<VariantRun> {
  const chars = req.system.length + req.user.length + JSON.stringify(req.schema).length
  if (!ctx.budget.allows(worstCaseCost(model, chars, MAX_TOKENS))) return { ...EMPTY, skipped: true, error: 'budget' }
  const call = await askModel(ctx.client, model, effort, req)
  ctx.budget.spend(call.cost)
  const { answer, ...rest } = call
  const log: CallLog = { ...rest, model, effort, fields: fields.length, raw: answer }
  return { ...readFillAnswer(answer, fields), calls: [log], cost: call.cost, seconds: call.seconds, error: call.error }
}

const single = (ctx: RunContext, c: EvalCase, fields: AiField[], model: ModelKey, effort: Effort) =>
  ask(ctx, buildFillRequest({ fields, details: c.details, documents: c.documents }), fields, model, effort)

/** The hosted service's prompt (facts, sources, questions) on Sonnet at high effort, as server/src/fill.ts sends it. */
const service = (ctx: RunContext, c: EvalCase, fields: AiField[]) =>
  ask(ctx, buildServiceFillRequest({ fields, details: c.details, facts: documentsAsFacts(c.documents), answers: [] }), fields, 'sonnet', 'high')

/** Haiku first; then Sonnet checks the whole form with Haiku's answers and may change any of them. */
async function cascade(ctx: RunContext, c: EvalCase, fields: AiField[]): Promise<VariantRun> {
  const first = ctx.haikuRuns.get(c.id) ?? (await single(ctx, c, fields, 'haiku', 'medium'))
  if (first.skipped) return first
  const req = reviewRequest({ fields, details: c.details, documents: c.documents }, first)
  const second = await ask(ctx, req, fields, 'sonnet', 'high')
  const failed = second.skipped || second.error
  return {
    ...(failed ? first : second),
    calls: [...first.calls, ...second.calls],
    cost: first.cost + second.cost,
    seconds: first.seconds + second.seconds,
    error: second.skipped ? 'budget: Sonnet review skipped' : (second.error ?? first.error),
    skipped: second.skipped,
  }
}

export async function runVariant(ctx: RunContext, v: Variant, c: EvalCase, fields: AiField[]): Promise<VariantRun> {
  if (v === 'cascade') return cascade(ctx, c, fields)
  if (v === 'service') return service(ctx, c, fields)
  const [model, effort] = SINGLE[v]
  const run = await single(ctx, c, fields, model, effort)
  if (v === 'haiku' && !run.skipped) ctx.haikuRuns.set(c.id, run)
  return run
}
