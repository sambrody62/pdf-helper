import { describe, expect, it } from 'vitest'
import { makeFactBackup, readFactBackup } from './factBackup'
import type { Fact, StoredDocument } from './factStore'

const doc: StoredDocument = {
  id: 'd1', title: 'Lease', addedAt: '2026-01-01T00:00:00.000Z', kind: 'pdf',
  blob: new Blob([new Uint8Array([37, 80, 68, 70, 0, 255])], { type: 'application/pdf' }),
}
const facts: Fact[] = [
  { id: 'f1', docId: 'd1', text: 'Rent: $900', page: 1, source: 'Lease', edited: false },
  { id: 'f2', docId: null, text: 'I have two kids', source: 'You told us', edited: true },
]

describe('fact backup', () => {
  it('round-trips documents (with their files) and facts', async () => {
    const result = readFactBackup(await makeFactBackup([doc], facts))
    if (!result.ok) throw new Error(result.message)
    expect(result.facts).toEqual(facts)
    const [back] = result.documents
    expect({ ...back, blob: null }).toEqual({ ...doc, blob: null })
    expect(back.blob.type).toBe('application/pdf')
    expect([...new Uint8Array(await back.blob.arrayBuffer())]).toEqual([37, 80, 68, 70, 0, 255])
  })

  it('says what to pick when the file is not a documents backup', () => {
    for (const text of ['not json', '{"app":"pdf-helper-signatures"}', JSON.stringify({ app: 'pdf-helper-documents', version: 1, documents: [{ id: 1 }], facts: [] })]) {
      const r = readFactBackup(text)
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.message).toMatch(/Back up my documents/)
    }
  })
})
