import { describe, it, expect } from 'vitest'
import { FAIL_LIMIT, FAIL_WINDOW_MS, Guard, ipKey } from '../src/guard'
import { MemoryStore } from './helpers'

const T = Date.UTC(2026, 11, 11, 12)

describe('Guard spend ledger', () => {
  it('reserves up to the cap and refuses past it', async () => {
    const g = new Guard(new MemoryStore())
    expect(await g.reserve('2026-12-11', 1.5, 2)).toBe(true)
    expect(await g.reserve('2026-12-11', 0.6, 2)).toBe(false)
    expect(await g.reserve('2026-12-11', 0.5, 2)).toBe(true)
  })

  it('never lets many calls at the same moment pass the cap together', async () => {
    const g = new Guard(new MemoryStore())
    const ok = await Promise.all(Array.from({ length: 50 }, () => g.reserve('2026-12-11', 0.3, 2)))
    expect(ok.filter(Boolean)).toHaveLength(6)
  })

  it('settles a reservation to the real cost', async () => {
    const store = new MemoryStore()
    const g = new Guard(store)
    await g.reserve('2026-12-11', 1, 2)
    await g.settle('2026-12-11', -0.9)
    expect(store.map.get('spend:2026-12-11')).toBeCloseTo(0.1, 6)
    await g.settle('2026-12-11', -5)
    expect(store.map.get('spend:2026-12-11')).toBe(0)
  })
})

describe('Guard requests and wrong codes', () => {
  it('locks an address out after too many wrong codes, for an hour', async () => {
    const g = new Guard(new MemoryStore())
    for (let i = 0; i < FAIL_LIMIT; i++) await g.failed('1.2.3.4', T)
    expect(await g.admit('1.2.3.4', T)).toBe(false)
    expect(await g.admit('5.6.7.8', T)).toBe(true)
    expect(await g.admit('1.2.3.4', T + FAIL_WINDOW_MS)).toBe(true)
  })

  it('forgets old windows so storage does not grow', async () => {
    const store = new MemoryStore()
    const g = new Guard(store)
    for (let i = 0; i < 20; i++) await g.admit(`10.0.0.${i}`, T)
    await g.failed('10.0.0.1', T)
    await g.admit('10.0.0.1', T + 2 * FAIL_WINDOW_MS)
    expect([...store.map.keys()].filter(k => k.startsWith('rl:') || k.startsWith('fail:'))).toHaveLength(1)
  })
})

describe('ipKey', () => {
  const req = (ip: string | null) => new Request('https://x', { headers: ip ? { 'cf-connecting-ip': ip } : {} })
  it('keeps an IPv4 address as is', () => expect(ipKey(req('1.2.3.4'))).toBe('1.2.3.4'))
  it('groups IPv6 by its /64, so one home network is one address', () => {
    expect(ipKey(req('2001:db8:1:2::5'))).toBe('2001:db8:1:2::/64')
    expect(ipKey(req('2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd'))).toBe('2001:db8:1:2::/64')
    expect(ipKey(req('2001:db8::1'))).toBe('2001:db8:0:0::/64')
  })
  it('falls back to one shared key', () => expect(ipKey(req(null))).toBe('unknown'))
})
