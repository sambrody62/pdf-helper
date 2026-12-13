import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'

/**
 * Who Escape closes first, topmost first. The menu opens on top of a panel, so it ranks above it.
 * The chooser on the paper opens on top of whatever panel is beside it, so it ranks above the panel.
 */
const ORDER = ['dialog', 'menu', 'chooser', 'panel', 'question', 'tool'] as const
export type EscapeLayer = (typeof ORDER)[number]

interface Entry { rank: number; seq: number; run: () => void }

interface Registry {
  add: (layer: EscapeLayer, run: () => void) => () => void
  top: () => Entry | undefined
}

function makeRegistry(): Registry {
  const entries = new Set<Entry>()
  let seq = 0
  return {
    add(layer, run) {
      const entry = { rank: ORDER.length - ORDER.indexOf(layer), seq: ++seq, run }
      entries.add(entry)
      return () => { entries.delete(entry) }
    },
    // Highest rank wins; within a rank, the one registered last (opened on top) wins.
    top: () => [...entries].sort((a, b) => b.rank - a.rank || b.seq - a.seq)[0],
  }
}

const Ctx = createContext<Registry | null>(null)

/** Holds the Escape layers. It has no listener of its own: `useEscapeListener` (in `EscapeRoot`) is the one listener. */
export function EscapeProvider({ children }: { children: ReactNode }) {
  const registry = useRef<Registry>(null)
  registry.current ??= makeRegistry()
  return <Ctx.Provider value={registry.current}>{children}</Ctx.Provider>
}

/** While `active`, Escape runs `onEscape` if this is the topmost active layer. */
export function useEscapeLayer(layer: EscapeLayer, active: boolean, onEscape: () => void): void {
  const registry = useContext(Ctx)
  const latest = useRef(onEscape)
  useEffect(() => { latest.current = onEscape })
  useEffect(() => {
    if (!registry || !active) return
    return registry.add(layer, () => latest.current())
  }, [registry, layer, active])
}

/** The app's one Escape listener: runs the topmost layer, and the key goes no further. */
export function useEscapeListener(): void {
  const registry = useContext(Ctx)
  useEffect(() => {
    if (!registry) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const entry = registry.top()
      if (!entry) return
      e.stopImmediatePropagation()
      entry.run()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [registry])
}
