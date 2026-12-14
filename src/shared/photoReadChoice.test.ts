import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPicturesChoice, setReadPicturesChoice } from './photoReadChoice'

describe('her choice about sending a picture to the AI', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('is not made until she answers, then remembered, and can be asked again', () => {
    expect(readPicturesChoice()).toBeNull()
    setReadPicturesChoice('no')
    expect(readPicturesChoice()).toBe('no')
    setReadPicturesChoice('yes')
    expect(readPicturesChoice()).toBe('yes')
    setReadPicturesChoice(null)
    expect(readPicturesChoice()).toBeNull()
  })

  it('counts as not made when storage is blocked or holds something else', () => {
    localStorage.setItem('pdf-helper.read-pictures', 'maybe')
    expect(readPicturesChoice()).toBeNull()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readPicturesChoice()).toBeNull()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => setReadPicturesChoice('yes')).not.toThrow()
  })
})
