import { createContext, useContext, type ReactNode } from 'react'

export interface Questions {
  /** The box the open question or check is about (its first widget's field name), or null. */
  active: string | null
  /** A card is showing (a question with no box has no `active`). */
  showing: boolean
  /** Opens the question or check for `name` (a pill or a box she tapped); with no name, goes on with the next one. */
  open: (name?: string) => void
  /** Closes the card. `returnFocus` (default true) puts the cursor back in its box. */
  close: (returnFocus?: boolean) => void
}

/** Nothing asked: a page drawn without Fill (a test, or before Fill is mounted) has no questions. */
const NONE: Questions = { active: null, showing: false, open: () => {}, close: () => {} }

const Ctx = createContext<Questions>(NONE)

/**
 * The one open question, shared so the paper (features/fill) can open a box's question and mark its box,
 * while Fill (features/ai) owns the questions. Neither imports the other.
 */
export function QuestionProvider({ value, children }: { value: Questions; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useQuestions = (): Questions => useContext(Ctx)
