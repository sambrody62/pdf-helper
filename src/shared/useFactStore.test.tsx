import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useFactStore, useFacts } from './useFactStore'
import { YOU_TOLD_US, addFacts } from './factStore'
import { failFactWrites, resetFactDb } from './factDb.memory.testutil'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))

beforeEach(resetFactDb)

describe('useFactStore', () => {
  it('loads, then follows changes made anywhere in the app', async () => {
    const { result } = renderHook(() => useFactStore())
    await waitFor(() => expect(result.current.facts).toEqual([]))
    expect(result.current.documents).toEqual([])
    await act(() => addFacts([{ docId: null, text: 'a', source: YOU_TOLD_US, edited: false }]))
    await waitFor(() => expect(result.current.facts?.map(f => f.text)).toEqual(['a']))
  })

  it('says so when a change cannot be saved', async () => {
    const { result } = renderHook(() => useFactStore())
    await waitFor(() => expect(result.current.facts).toEqual([]))
    failFactWrites()
    let out: unknown = 'not run'
    await act(async () => { out = await result.current.change(() => addFacts([])) })
    expect(out).toBeNull()
    expect(result.current.error).toMatch(/couldn't save/i)
  })
})

describe('useFacts', () => {
  it('gives just the facts, empty while loading', async () => {
    await addFacts([{ docId: null, text: 'b', source: YOU_TOLD_US, edited: false }])
    const { result } = renderHook(() => useFacts())
    expect(result.current).toEqual([])
    await waitFor(() => expect(result.current.map(f => f.text)).toEqual(['b']))
  })
})
