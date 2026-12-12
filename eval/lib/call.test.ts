import type Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it, vi } from 'vitest'
import { askModel, MAX_TOKENS } from './call'

const reply = { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"answers":[]}' }], usage: { input_tokens: 10, output_tokens: 5 } }
const fakeClient = () => {
  const create = vi.fn().mockResolvedValue(reply)
  return { client: { messages: { create } } as unknown as Anthropic, create }
}
const req = { system: 's', user: 'u', schema: {} }

describe('askModel reply limit', () => {
  it('uses MAX_TOKENS unless told otherwise', async () => {
    const { client, create } = fakeClient()
    await askModel(client, 'sonnet', 'high', req)
    expect(create.mock.calls[0][0].max_tokens).toBe(MAX_TOKENS)
  })

  it('takes a smaller limit for a run with a tight budget', async () => {
    const { client, create } = fakeClient()
    const r = await askModel(client, 'sonnet', 'high', req, 8000)
    expect(create.mock.calls[0][0].max_tokens).toBe(8000)
    expect(r.answer).toEqual({ answers: [] })
  })
})
