import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DocAction } from '../../shared/docReducer'
import type { SourcedValue } from '../../shared/fieldStatus'
import { writeInOrder, type Placed } from './writeInOrder'

const details = { kind: 'details' } as const
const at = (name: string, page: number, order: number): Placed => ({ row: { name, value: name.toUpperCase(), source: details }, page, order })

const reduce = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('reduce'), media: q }))

describe('writeInOrder', () => {
  beforeEach(() => { vi.useFakeTimers(); reduce(false) })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('writes answers in reading order (page, then row), 220 ms apart', async () => {
    const seen: DocAction[] = []
    const done = writeInOrder([at('c', 2, 0), at('b', 1, 5), at('a', 1, 1)], a => seen.push(a))
    const names = () => seen.map(a => (a.type === 'fillSure' ? a.rows.map((r: SourcedValue) => r.name).join() : a.type))
    expect(names()).toEqual(['a'])
    await vi.advanceTimersByTimeAsync(219)
    expect(names()).toEqual(['a'])
    await vi.advanceTimersByTimeAsync(1)
    expect(names()).toEqual(['a', 'b'])
    await vi.advanceTimersByTimeAsync(220)
    expect(names()).toEqual(['a', 'b', 'c'])
    await done
    expect(seen[0]).toEqual({ type: 'fillSure', rows: [{ name: 'a', value: 'A', source: details }] })
  })

  it('writes them all at once when she asked for less motion', async () => {
    reduce(true)
    const seen: DocAction[] = []
    await writeInOrder([at('b', 1, 2), at('a', 1, 1)], a => seen.push(a))
    expect(seen).toEqual([{ type: 'fillSure', rows: [{ name: 'a', value: 'A', source: details }, { name: 'b', value: 'B', source: details }] }])
  })

  it('stops when the fill is cancelled', async () => {
    const seen: DocAction[] = []
    const stop = new AbortController()
    const done = writeInOrder([at('a', 1, 1), at('b', 1, 2)], a => seen.push(a), stop.signal)
    stop.abort()
    await vi.advanceTimersByTimeAsync(500)
    await done
    expect(seen).toHaveLength(1)
  })

  it('tells the page about each fresh box, so it can wipe in', async () => {
    const fresh: string[] = []
    await writeInOrder([at('a', 1, 1)], () => {}, undefined, name => fresh.push(name))
    expect(fresh).toEqual(['a'])
  })
})
