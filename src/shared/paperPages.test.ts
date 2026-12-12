import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPaperPages } from './paperPages'
import { addDocument, savePages } from './factStore'
import { resetFactDb } from './factDb.memory.testutil'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))

beforeEach(resetFactDb)

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

describe('loadPaperPages', () => {
  it('gives every kept page with its paper title', async () => {
    const d = await addDocument({ title: 'Court order', kind: 'pdf', blob: pdf() })
    await savePages(d.id, [{ page: 3, text: 'Case No. 24-FA-1' }])
    expect(await loadPaperPages()).toEqual([{ docId: d.id, title: 'Court order', page: 3, text: 'Case No. 24-FA-1' }])
  })

  it('leaves out pages whose paper is gone', async () => {
    await savePages('gone', [{ page: 1, text: 'x' }])
    expect(await loadPaperPages()).toEqual([])
  })
})
