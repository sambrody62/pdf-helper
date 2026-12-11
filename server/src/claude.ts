import Anthropic from '@anthropic-ai/sdk'
import { ServiceError, type Deps, type Env } from './env'
import { reserveSpend, settleSpend, sonnetCost, sonnetWorstCase } from './spend'

export const MODEL = 'claude-sonnet-5-5'
/** Same price as Sonnet 5.5, so the cost math holds if a refusal falls back to it. */
const FALLBACK = 'claude-sonnet-5'
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

export interface AskInput {
  system: string
  content: Anthropic.Beta.BetaContentBlockParam[]
  schema: Record<string, unknown>
  maxTokens: number
  effort: 'low' | 'medium' | 'high'
  /** Page images in content, for the cost guess. */
  images?: number
}

function inputChars(a: AskInput): number {
  const text = a.content.reduce((n, b) => n + (b.type === 'text' ? b.text.length : 0), 0)
  return a.system.length + text + JSON.stringify(a.schema).length
}

function readJson(msg: Anthropic.Beta.BetaMessage): unknown {
  if (msg.stop_reason === 'refusal') throw new ServiceError('upstream', 'refusal')
  if (msg.stop_reason === 'max_tokens') throw new ServiceError('upstream', 'max_tokens')
  const text = msg.content.find(b => b.type === 'text')
  if (!text || text.type !== 'text') throw new ServiceError('upstream', 'no_text')
  try {
    return JSON.parse(text.text)
  } catch {
    throw new ServiceError('upstream', 'not_json')
  }
}

async function send(env: Env, deps: Deps, a: AskInput): Promise<Anthropic.Beta.BetaMessage> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, fetch: deps.fetch, maxRetries: 1 })
  try {
    return await client.beta.messages.create({
      model: MODEL,
      betas: [FALLBACK_BETA],
      fallbacks: [{ model: FALLBACK }],
      max_tokens: a.maxTokens,
      system: [{ type: 'text', text: a.system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: a.content }],
      output_config: { effort: a.effort, format: { type: 'json_schema', schema: a.schema } },
    })
  } catch (e) {
    if (e instanceof Anthropic.APIError) throw new ServiceError('upstream', `api_${e.status ?? 'network'}`)
    throw e
  }
}

/** One structured-output call to Sonnet: holds its worst-case cost against the daily cap first, then records the real cost. */
export async function askClaude(env: Env, deps: Deps, a: AskInput): Promise<unknown> {
  const held = sonnetWorstCase(inputChars(a), a.maxTokens, a.images)
  await reserveSpend(env, deps, held)
  let msg: Anthropic.Beta.BetaMessage
  try {
    msg = await send(env, deps, a)
  } catch (e) {
    // An API error reply is not billed: give the held amount back. Anything else keeps it held.
    if (e instanceof ServiceError) await settleSpend(env, deps, held, 0)
    throw e
  }
  await settleSpend(env, deps, held, sonnetCost(msg.usage))
  return readJson(msg)
}
