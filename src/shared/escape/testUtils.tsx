import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { EscapeProvider, useEscapeListener } from './EscapeContext'

function Listener({ children }: { children: ReactNode }) {
  useEscapeListener()
  return children
}

/** Wraps `children` the way the app does: the Escape layers plus the one listener. */
export function WithEscape({ children }: { children: ReactNode }) {
  return <EscapeProvider><Listener>{children}</Listener></EscapeProvider>
}

/** `render` inside the app's Escape handling, for anything that closes with Escape. */
export function renderWithEscape(ui: ReactElement, options?: RenderOptions) {
  return render(ui, { wrapper: WithEscape, ...options })
}
