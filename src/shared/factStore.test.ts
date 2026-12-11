import { describe, it, expect, beforeEach } from 'vitest'
import { addFact, listFacts } from './factStore'

describe('factStore (stub)', () => {
  beforeEach(() => localStorage.clear())

  it('keeps facts with an id and where they came from', async () => {
    expect(await listFacts()).toEqual([])
    const fact = await addFact('County: Mercer', 'You told us')
    expect(fact).toEqual({ id: expect.any(String), text: 'County: Mercer', source: 'You told us' })
    expect(await listFacts()).toEqual([fact])
  })
})
