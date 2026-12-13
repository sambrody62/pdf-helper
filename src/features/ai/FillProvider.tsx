import { createContext, useContext, type ReactNode } from 'react'
import { useFill, type FillSession } from './useFill'
import './ai.css'

const Ctx = createContext<FillSession | null>(null)

/** Holds the one Fill session above the panels, so questions and answers survive a panel closing. */
export function FillProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useFill()}>{children}</Ctx.Provider>
}

/** The Fill session. Throws outside `FillProvider`, which `App` mounts. */
export function useFillSession(): FillSession {
  const fill = useContext(Ctx)
  if (!fill) throw new Error('useFillSession needs a FillProvider')
  return fill
}
