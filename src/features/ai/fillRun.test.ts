import { describe, it, expect, vi } from 'vitest'
import type { FieldStatus } from '../../shared/fieldStatus'
import type { OpenDoc } from '../../shared/types'
import { emptySession } from './aiSession'
import { endRun, newTally, type Run, type Tally } from './fillRun'

const REVIEW: FieldStatus = { kind: 'review', value: 'x', source: { kind: 'guess' } }

function fakeRun(status: Record<string, FieldStatus>, tally: Partial<Tally> = {}) {
  const doc = { name: 'a.pdf', bytes: new Uint8Array(), pages: [], overlays: [], fields: {}, askedFields: [], laterFields: [], status } as OpenDoc
  const r: Run = {
    doc: () => doc, saved: () => ({}), ready: async () => {}, dispatch: vi.fn(), signal: new AbortController().signal,
    show: vi.fn(), say: vi.fn(), openPanel: vi.fn(), closeFill: vi.fn(), retry: vi.fn(), needCode: vi.fn(),
    session: { current: emptySession() }, tally: { current: { ...newTally(), ...tally } },
  }
  return r
}
const said = (r: Run) => vi.mocked(r.say).mock.lastCall?.[0]

describe('endRun: one message saying how the Fill went', () => {
  it('counts every answer still waiting in the document, not only this run’s; the checks show on the paper, not in the panel', () => {
    const r = fakeRun({ a: REVIEW, b: REVIEW, c: { kind: 'filled', source: { kind: 'details' } } })
    endRun(r)
    expect(said(r)).toEqual({ text: 'Check 2 answers we weren’t sure of. They’re marked on the paper.', tone: 'info' })
    expect(r.closeFill).toHaveBeenCalled()
    expect(r.openPanel).not.toHaveBeenCalled()
  })

  it('says it for one answer', () => {
    const r = fakeRun({ a: REVIEW })
    endRun(r)
    expect(said(r)?.text).toBe('Check 1 answer we weren’t sure of. It’s marked on the paper.')
  })

  it('keeps the answers to check after an offline or two-people warning', () => {
    const r = fakeRun({ a: REVIEW }, { offline: true })
    endRun(r)
    expect(said(r)).toEqual({ text: 'You’re offline. Filled what’s saved on this device. Check 1 answer we weren’t sure of. It’s marked on the paper.', tone: 'warning' })
    expect(r.closeFill).toHaveBeenCalled()
    expect(r.openPanel).not.toHaveBeenCalled()
  })

  it('never says All set when the AI didn’t run because she cancelled the access code', () => {
    const wrote = fakeRun({}, { wrote: 2, noAi: true })
    endRun(wrote)
    expect(said(wrote)).toEqual({ text: 'Filled what’s saved on this device. The AI didn’t fill the rest.', tone: 'info' })
    const none = fakeRun({}, { noAi: true })
    endRun(none)
    expect(said(none)?.text).toBe('The AI didn’t fill anything. Press Fill to try again.')
  })
})
