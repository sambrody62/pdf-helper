import { afterEach, describe, expect, it, vi } from 'vitest'
import { isEmail, takeAddresses, loadRecent, rememberRecent, suggest, formatSize, sentTo, RECENT_KEY } from './addresses'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('isEmail', () => {
  it('accepts normal addresses and rejects junk', () => {
    expect(isEmail('mom@example.com')).toBe(true)
    expect(isEmail('a.b+c@mail.co.uk')).toBe(true)
    expect(isEmail('mom')).toBe(false)
    expect(isEmail('mom@')).toBe(false)
    expect(isEmail('a b@example.com')).toBe(false)
    expect(isEmail('a@b')).toBe(false)
  })
})

describe('recent addresses', () => {
  it('starts empty', () => {
    expect(loadRecent()).toEqual([])
  })

  it('remembers newest first, without repeats, up to 10', () => {
    rememberRecent(['a@x.com'])
    rememberRecent(['b@x.com', 'A@x.com'])
    expect(loadRecent()).toEqual(['b@x.com', 'A@x.com'])
    rememberRecent(Array.from({ length: 12 }, (_, i) => `p${i}@x.com`))
    expect(loadRecent()).toHaveLength(10)
    expect(loadRecent()[0]).toBe('p0@x.com')
  })

  it('ignores a broken saved list', () => {
    localStorage.setItem(RECENT_KEY, '{not json')
    expect(loadRecent()).toEqual([])
    localStorage.setItem(RECENT_KEY, '{"a":1}')
    expect(loadRecent()).toEqual([])
  })

  it('keeps working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('no', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('no', 'SecurityError') })
    expect(loadRecent()).toEqual([])
    expect(() => rememberRecent(['a@x.com'])).not.toThrow()
  })
})

describe('suggest', () => {
  const recent = ['mom@x.com', 'dad@x.com', 'landlord@y.com']
  it('matches what she typed and skips ones already added', () => {
    expect(suggest(recent, 'd', ['dad@x.com'])).toEqual(['landlord@y.com'])
    expect(suggest(recent, 'MOM', [])).toEqual(['mom@x.com'])
    expect(suggest(recent, '', ['mom@x.com'])).toEqual(['dad@x.com', 'landlord@y.com'])
  })
})

describe('formatSize', () => {
  it('reads nicely', () => {
    expect(formatSize(500)).toBe('1 KB')
    expect(formatSize(340 * 1024)).toBe('340 KB')
    expect(formatSize(1.25 * 1024 * 1024)).toBe('1.3 MB')
  })
})

describe('takeAddresses', () => {
  it('moves good addresses to the list and leaves bad text behind', () => {
    expect(takeAddresses(['a@x.com'], ' b@x.com, nope ;A@X.com ')).toEqual({ to: ['a@x.com', 'b@x.com'], leftover: 'nope' })
    expect(takeAddresses([], '  ')).toEqual({ to: [], leftover: '' })
  })
})

describe('sentTo', () => {
  it('lists the people', () => {
    expect(sentTo(['a@x.com'])).toBe('Sent to a@x.com.')
    expect(sentTo(['a@x.com', 'b@x.com'])).toBe('Sent to a@x.com and b@x.com.')
    expect(sentTo(['a@x.com', 'b@x.com', 'c@x.com'])).toBe('Sent to a@x.com, b@x.com and c@x.com.')
  })
})
