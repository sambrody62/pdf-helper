import { readServiceAnswer, type ServiceFillResult } from '../../src/shared/aiServiceAnswer'
import { buildServiceFillRequest } from '../../src/shared/aiServiceFill'
import { askClaude } from './claude'
import type { Deps, Env } from './env'
import { readFillBody } from './validate'

/** POST /v1/fill — same prompt rules as the eval, plus facts, form instructions, paper excerpts, sources and questions. */
export async function fill(body: unknown, env: Env, deps: Deps): Promise<ServiceFillResult> {
  const input = readFillBody(body)
  const req = buildServiceFillRequest(input)
  const raw = await askClaude(env, deps, {
    system: req.system,
    content: [{ type: 'text', text: req.user }],
    schema: req.schema,
    maxTokens: 16000,
    effort: 'high',
  })
  return readServiceAnswer(raw, input.fields, input.facts, input.excerpts)
}
