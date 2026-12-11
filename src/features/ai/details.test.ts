import { describe, it, expect, beforeEach, vi } from 'vitest'
import { loadDetails, saveDetails, detailsForAi, EMPTY_DETAILS } from './details'

describe('my details storage', () => {
  beforeEach(() => localStorage.clear())

  it('starts empty', () => {
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
  })

  it('saves and loads back', () => {
    const d = { ...EMPTY_DETAILS, name: 'Jane', phone: '555' }
    saveDetails(d)
    expect(loadDetails()).toEqual(d)
  })

  it('ignores broken or odd saved data', () => {
    localStorage.setItem('pdf-helper.my-details', '{nope')
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ name: 5, email: 'a@b.c' }))
    expect(loadDetails()).toEqual({ ...EMPTY_DETAILS, email: 'a@b.c' })
  })

  it('does not crash when storage is blocked', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(loadDetails()).toEqual(EMPTY_DETAILS)
    spy.mockRestore()
  })

  it('sends only filled-in details to the AI', () => {
    expect(detailsForAi({ ...EMPTY_DETAILS, name: ' Jane ', other: '' })).toEqual({ name: 'Jane' })
  })
})
