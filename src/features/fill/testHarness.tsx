// Test-only stand-in for DocContext: a real reducer without pdf.js.
// Use in a test with:
//   vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react'
import { afterEach } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { docReducer, initialState, type DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'

interface Value { state: DocState; dispatch: Dispatch<DocAction>; pdf: null }
const Ctx = createContext<Value | null>(null)
let latest: DocState = initialState

// Vitest globals are off, so Testing Library can't clean up by itself.
afterEach(cleanup)

export const docContextMock = {
  useDoc: (): Value => useContext(Ctx)!,
}

/** A document with `pageCount` pages after `actions` are applied. */
export function makeState(actions: DocAction[] = [], pageCount = 1): DocState {
  const open: DocAction = { type: 'open', name: 'form.pdf', bytes: new Uint8Array([1]), pageCount }
  return [open, ...actions].reduce(docReducer, initialState)
}

function Provider({ start, children }: { start: DocState; children: ReactNode }) {
  const [state, dispatch] = useReducer(docReducer, start)
  latest = state
  return <Ctx.Provider value={{ state, dispatch, pdf: null }}>{children}</Ctx.Provider>
}

/** Render `ui` inside the test document. `current()` returns the latest state. */
export function renderWithDoc(ui: ReactNode, start: DocState = makeState()) {
  const result = render(<Provider start={start}>{ui}</Provider>)
  return { ...result, current: () => latest }
}
