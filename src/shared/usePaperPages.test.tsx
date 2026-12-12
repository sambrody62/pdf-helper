import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { usePaperPages } from './usePaperPages'
import { addDocument, deleteDocument, savePages } from './factStore'
import { resetFactDb } from './factDb.memory.testutil'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))

beforeEach(resetFactDb)

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

describe('usePaperPages', () => {
  it('gives every kept page with its paper title, and follows changes', async () => {
    const { result } = renderHook(() => usePaperPages())
    await waitFor(() => expect(result.current).toEqual([]))
    const d = await act(() => addDocument({ title: 'Order', kind: 'pdf', blob: pdf() }))
    await act(() => savePages(d.id, [{ page: 1, text: 'Judge Lee' }]))
    await waitFor(() => expect(result.current).toEqual([{ docId: d.id, title: 'Order', page: 1, text: 'Judge Lee' }]))
    await act(() => deleteDocument(d.id))
    await waitFor(() => expect(result.current).toEqual([]))
  })

  it('leaves out pages whose paper is gone', async () => {
    await savePages('gone', [{ page: 1, text: 'x' }])
    const { result } = renderHook(() => usePaperPages())
    await waitFor(() => expect(result.current).toEqual([]))
  })
})
