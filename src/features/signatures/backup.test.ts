import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup'
import type { SavedSignature } from './types'

const PNG = 'data:image/png;base64,iVBORw0KGgo='
const sig: SavedSignature = { id: 'a', name: 'Jane', dataUrl: PNG, aspect: 3, created: '2026-12-10T10:00:00.000Z' }

describe('backup', () => {
  it('round-trips saved signatures without their ids', () => {
    const text = makeBackup([sig])
    expect(text).not.toContain('"id"')
    expect(readBackup(text)).toEqual({ ok: true, signatures: [{ name: 'Jane', dataUrl: PNG, aspect: 3, created: sig.created }] })
  })

  it('rejects text that is not a backup', () => {
    expect(readBackup('hello')).toEqual({ ok: false, message: expect.stringMatching(/isn't a signature backup/) })
    expect(readBackup('{"a":1}').ok).toBe(false)
  })

  it('rejects a backup with a broken signature', () => {
    const bad = JSON.stringify({ app: 'pdf-helper-signatures', version: 1, signatures: [{ name: 'x', dataUrl: 'javascript:1', aspect: 2, created: 'y' }] })
    expect(readBackup(bad).ok).toBe(false)
    const badAspect = JSON.stringify({ app: 'pdf-helper-signatures', version: 1, signatures: [{ name: 'x', dataUrl: PNG, aspect: -1, created: 'y' }] })
    expect(readBackup(badAspect).ok).toBe(false)
  })

  it('accepts an empty backup', () => {
    expect(readBackup(makeBackup([]))).toEqual({ ok: true, signatures: [] })
  })
})
