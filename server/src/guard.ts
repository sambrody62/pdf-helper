import type { Env } from './env'

export const RATE_LIMIT = 30
export const RATE_WINDOW_MS = 10 * 60_000
/** Wrong access codes allowed per address per FAIL_WINDOW_MS before it must wait. */
export const FAIL_LIMIT = 10
export const FAIL_WINDOW_MS = 60 * 60_000

/** The part of Durable Object storage we use (ctx.storage), or a Map in tests. */
export interface GuardStore {
  get<T>(key: string): Promise<T | undefined>
  put<T>(key: string, value: T): Promise<void>
  delete(keys: string[]): Promise<number>
  list<T>(options: { prefix: string }): Promise<Map<string, T>>
}

/**
 * Counters that must not race: the day's spend, requests and wrong codes per address.
 * One instance runs in one Durable Object, and every method runs one at a time, so
 * many requests at the same moment can't all read the same old total.
 */
export class Guard {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly store: GuardStore) {}

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn)
    this.queue = next.catch(() => undefined)
    return next
  }

  private async num(key: string): Promise<number> {
    return Number((await this.store.get(key)) ?? 0) || 0
  }

  /** Drop counters from windows before `win` for this kind. */
  private async roll(kind: string, win: number): Promise<void> {
    const last = await this.store.get<number>(`last:${kind}`)
    if (last === win) return
    const old = await this.store.list({ prefix: `${kind}:` })
    const stale = [...old.keys()].filter(k => !k.startsWith(`${kind}:${win}:`))
    if (stale.length) await this.store.delete(stale)
    await this.store.put(`last:${kind}`, win)
  }

  /** Counts a request from `ip`. False when it sent too many, or too many wrong codes. */
  admit(ip: string, now: number): Promise<boolean> {
    return this.serial(async () => {
      const rl = Math.floor(now / RATE_WINDOW_MS)
      const fw = Math.floor(now / FAIL_WINDOW_MS)
      await this.roll('rl', rl)
      await this.roll('fail', fw)
      if ((await this.num(`fail:${fw}:${ip}`)) >= FAIL_LIMIT) return false
      const key = `rl:${rl}:${ip}`
      const count = await this.num(key)
      if (count >= RATE_LIMIT) return false
      await this.store.put(key, count + 1)
      return true
    })
  }

  /** Counts a wrong access code from `ip`. */
  failed(ip: string, now: number): Promise<void> {
    return this.serial(async () => {
      const key = `fail:${Math.floor(now / FAIL_WINDOW_MS)}:${ip}`
      await this.store.put(key, (await this.num(key)) + 1)
    })
  }

  /** Holds `amount` dollars of today's budget. False (nothing held) when that would pass `cap`. */
  reserve(day: string, amount: number, cap: number): Promise<boolean> {
    return this.serial(async () => {
      const key = `spend:${day}`
      const spent = await this.num(key)
      if (spent + amount > cap) return false
      await this.store.put(key, spent + amount)
      return true
    })
  }

  /** Adds `delta` (real cost minus what was held; can be negative) to the day's total. */
  settle(day: string, delta: number): Promise<void> {
    return this.serial(async () => {
      const key = `spend:${day}`
      await this.store.put(key, Math.max(0, (await this.num(key)) + delta))
    })
  }
}

/** The one Guard every Worker instance shares. */
export function guardOf(env: Env) {
  return env.GUARD.get(env.GUARD.idFromName('global'))
}

/** The caller's address; a whole IPv6 /64 counts as one, since one home gets billions. */
export function ipKey(req: Request): string {
  const ip = req.headers.get('CF-Connecting-IP')
  if (!ip) return 'unknown'
  if (!ip.includes(':')) return ip
  const [head, tail = ''] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = ip.includes('::') && tail ? tail.split(':') : []
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return `${groups.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '').toLowerCase()).join(':')}::/64`
}
