import type { DocAction } from '../../shared/docReducer'
import type { SourcedValue } from '../../shared/fieldStatus'

/** A sure answer with its place on the form: page, then its order on the form. */
export interface Placed { row: SourcedValue; page: number; order: number }

const GAP_MS = 220

export const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = (ms: number, signal?: AbortSignal) => new Promise<void>(done => {
  const timer = setTimeout(done, ms)
  signal?.addEventListener('abort', () => { clearTimeout(timer); done() }, { once: true })
})

/** Answers in reading order: page, then their order on the form. */
export const inReadingOrder = (placed: Placed[]) => [...placed].sort((a, b) => a.page - b.page || a.order - b.order).map(p => p.row)

/**
 * Writes sure answers in reading order, one every 220 ms so she sees them land, or all at once
 * when she asked for less motion. `onFresh` hears each box just written. Stops when `signal` aborts.
 */
export async function writeInOrder(placed: Placed[], dispatch: (a: DocAction) => void, signal?: AbortSignal, onFresh?: (name: string) => void) {
  const rows = inReadingOrder(placed)
  if (!rows.length) return
  if (lessMotion()) {
    dispatch({ type: 'fillSure', rows })
    return
  }
  for (const [i, row] of rows.entries()) {
    if (i > 0) await pause(GAP_MS, signal)
    if (signal?.aborted) return
    dispatch({ type: 'fillSure', rows: [row] })
    onFresh?.(row.name)
  }
}
