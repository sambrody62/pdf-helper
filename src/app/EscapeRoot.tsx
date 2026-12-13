import type { ReactNode } from 'react'
import { EscapeProvider, useEscapeListener } from '../shared/escape/EscapeContext'

function Listener({ children }: { children: ReactNode }) {
  useEscapeListener()
  return children
}

/** The Escape layers plus the app's only Escape listener (on `document`). */
export function EscapeRoot({ children }: { children: ReactNode }) {
  return <EscapeProvider><Listener>{children}</Listener></EscapeProvider>
}
