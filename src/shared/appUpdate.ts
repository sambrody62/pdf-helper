/** The PWA plugin's `registerSW` (virtual:pwa-register), narrowed to what the app passes. */
export type RegisterSW = (options: { onNeedReload?: () => void }) => unknown

export interface AppUpdate {
  /** A new version took over: reload now, or wait if a PDF is open. */
  needReload: () => void
  /** Whether a PDF is open. Closing one while a new version waits reloads. */
  setDocOpen: (open: boolean) => void
  /** True while a new version waits for the PDF to close. */
  isWaiting: () => boolean
  /** Hears when a new version starts waiting. Returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void
}

/**
 * Never reloads while a PDF is open, so a new version can't wipe her work.
 * `reload` runs at most once.
 */
export function createAppUpdate(reload: () => void): AppUpdate {
  let ready = false
  let docOpen = false
  let reloaded = false
  const listeners = new Set<() => void>()
  const reloadOnce = () => {
    if (reloaded) return
    reloaded = true
    reload()
  }
  return {
    needReload() {
      ready = true
      if (!docOpen) reloadOnce()
      else listeners.forEach(l => l())
    },
    setDocOpen(open) {
      docOpen = open
      if (!open && ready) reloadOnce()
    },
    isWaiting: () => ready && docOpen && !reloaded,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/** Registers the service worker; `onNeedReload` stops the plugin reloading the page by itself. */
export function startAppUpdate(register: RegisterSW, update: AppUpdate): void {
  register({ onNeedReload: update.needReload })
}

/** The app's one gate, started in main.tsx. */
export const appUpdate = createAppUpdate(() => window.location.reload())
