import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env'
import { Guard } from './guard'

/** The Durable Object that holds the Guard. Workers call these methods over RPC. */
export class GuardObject extends DurableObject<Env> {
  private readonly guard = new Guard(this.ctx.storage)

  admit(ip: string, now: number) { return this.guard.admit(ip, now) }
  failed(ip: string, now: number) { return this.guard.failed(ip, now) }
  reserve(day: string, amount: number, cap: number) { return this.guard.reserve(day, amount, cap) }
  settle(day: string, delta: number) { return this.guard.settle(day, delta) }
}
