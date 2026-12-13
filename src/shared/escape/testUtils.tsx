import { fireEvent, render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { EscapeProvider, useEscapeLayer, useEscapeListener } from './EscapeContext'

/** Stands in for a picked tool under a dialog: it must not hear an Escape the dialog took. */
export function ToolLayer({ onEscape }: { onEscape: () => void }) {
  useEscapeLayer('tool', true, onEscape)
  return null
}

/** Escape with focus nowhere (on the page body), as after a tap on the paper. */
export function escapeFromBody() {
  ;(document.activeElement as HTMLElement | null)?.blur?.()
  fireEvent.keyDown(document.body, { key: 'Escape' })
}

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
