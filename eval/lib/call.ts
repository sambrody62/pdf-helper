import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import type { FillRequest } from '../../src/shared/aiFillPrompt'
import { MODELS, callCost, type ModelKey, type Tokens } from './cost'

export type Effort = 'low' | 'medium' | 'high'
export const MAX_TOKENS = 16000

/** .env.local in this checkout, else in the main checkout (worktrees don't have it). */
function envFile(): string {
  const here = resolve(dirname(new URL(import.meta.url).pathname), '../..')
  const local = join(here, '.env.local')
  if (existsSync(local)) return local
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: here, encoding: 'utf8' }).trim()
  return join(resolve(here, common), '..', '.env.local')
}

/** The API key from .env.local. Never printed. */
export function makeClient(): Anthropic {
  const file = envFile()
  const line = existsSync(file) ? readFileSync(file, 'utf8').split('\n').find(l => /^\s*ANTHROPIC_API_KEY\s*=/.test(l)) : undefined
  const apiKey = line?.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '')
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not found in .env.local')
  return new Anthropic({ apiKey })
}

export interface CallResult {
  /** The parsed JSON answer, or null when the call failed. */
  answer: unknown
  tokens: Tokens & { thinking: number }
  cost: number
  seconds: number
  stopReason: string
  error?: string
}

function readText(msg: Anthropic.Message): { answer: unknown; error?: string } {
  if (msg.stop_reason === 'refusal') return { answer: null, error: `refusal (${msg.stop_details?.category ?? 'no category'})` }
  if (msg.stop_reason === 'max_tokens') return { answer: null, error: 'hit max_tokens' }
  const text = msg.content.find(b => b.type === 'text')
  if (!text || text.type !== 'text') return { answer: null, error: 'no text in reply' }
  try {
    return { answer: JSON.parse(text.text) }
  } catch {
    return { answer: null, error: 'reply was not JSON' }
  }
}

/** One fill request to one model. API errors are returned, not thrown, so the run carries on. */
export async function askModel(client: Anthropic, model: ModelKey, effort: Effort, req: FillRequest, maxTokens = MAX_TOKENS): Promise<CallResult> {
  const start = Date.now()
  try {
    const msg = await client.messages.create({
      model: MODELS[model].id,
      max_tokens: maxTokens,
      system: req.system,
      messages: [{ role: 'user', content: req.user }],
      output_config: { effort, format: { type: 'json_schema', schema: req.schema } },
    })
    const u = msg.usage
    const tokens = {
      input: u.input_tokens,
      output: u.output_tokens,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      thinking: u.output_tokens_details?.thinking_tokens ?? 0,
    }
    const seconds = (Date.now() - start) / 1000
    return { ...readText(msg), tokens, cost: callCost(model, tokens), seconds, stopReason: msg.stop_reason ?? 'none' }
  } catch (e) {
    if (!(e instanceof Anthropic.APIError)) throw e
    const seconds = (Date.now() - start) / 1000
    const tokens = { input: 0, output: 0, thinking: 0 }
    return { answer: null, tokens, cost: 0, seconds, stopReason: 'api_error', error: `API ${e.status}: ${e.message}` }
  }
}
