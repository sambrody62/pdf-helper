import { describe, expect, it, vi } from 'vitest'
import { createAppUpdate, startAppUpdate, type RegisterSW } from './appUpdate'

/** Stands in for the PWA plugin's registerSW: keeps the options so a test can say "a new version took over". */
function fakeRegister() {
  const calls: Parameters<RegisterSW>[0][] = []
  const register: RegisterSW = options => { calls.push(options) }
  return { register, calls, newVersion: () => calls[0].onNeedReload!() }
}

function setup() {
  const reload = vi.fn()
  const update = createAppUpdate(reload)
  const sw = fakeRegister()
  startAppUpdate(sw.register, update)
  return { reload, update, sw }
}

describe('updating to a new version', () => {
  it('registers the service worker once, handing it onNeedReload so the plugin never reloads by itself', () => {
    const { sw } = setup()
    expect(sw.calls).toHaveLength(1)
    expect(sw.calls[0].onNeedReload).toBeTypeOf('function')
  })

  it('reloads right away when no PDF is open', () => {
    const { reload, sw } = setup()
    sw.newVersion()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('waits while a PDF is open, and tells whoever listens', () => {
    const { reload, update, sw } = setup()
    const heard = vi.fn()
    update.subscribe(heard)
    update.setDocOpen(true)
    sw.newVersion()
    expect(reload).not.toHaveBeenCalled()
    expect(update.isWaiting()).toBe(true)
    expect(heard).toHaveBeenCalled()
  })

  it('reloads once the PDF is closed', () => {
    const { reload, update, sw } = setup()
    update.setDocOpen(true)
    sw.newVersion()
    update.setDocOpen(true)
    expect(reload).not.toHaveBeenCalled()
    update.setDocOpen(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('opening and closing PDFs with no new version never reloads', () => {
    const { reload, update } = setup()
    update.setDocOpen(true)
    update.setDocOpen(false)
    expect(reload).not.toHaveBeenCalled()
    expect(update.isWaiting()).toBe(false)
  })

  it('reloads only once, however often it is told', () => {
    const { reload, update, sw } = setup()
    sw.newVersion()
    sw.newVersion()
    update.setDocOpen(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('a listener that unsubscribes hears nothing more', () => {
    const { update, sw } = setup()
    const heard = vi.fn()
    update.subscribe(heard)()
    update.setDocOpen(true)
    sw.newVersion()
    expect(heard).not.toHaveBeenCalled()
  })
})
