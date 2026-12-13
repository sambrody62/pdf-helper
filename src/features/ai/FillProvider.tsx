import { createContext, useContext, type ReactNode } from 'react'
import { QuestionProvider } from '../../shared/questions/QuestionContext'
import { useFill, type FillSession } from './useFill'
import { useQuestionFlow, type Flow } from './useQuestionFlow'
import './ai.css'
import './question.css'

const Ctx = createContext<FillSession | null>(null)
const FlowCtx = createContext<Flow | null>(null)

/** The questions and checks, one at a time; shared through `QuestionProvider` so the paper can open them. */
function FlowHost({ children }: { children: ReactNode }) {
  const flow = useQuestionFlow(useFillSession())
  return <FlowCtx.Provider value={flow}><QuestionProvider value={flow.questions}>{children}</QuestionProvider></FlowCtx.Provider>
}

/** Holds the one Fill session above the panels, so questions and answers survive a panel closing. */
export function FillProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useFill()}><FlowHost>{children}</FlowHost></Ctx.Provider>
}

/** The Fill session. Throws outside `FillProvider`, which `App` mounts. */
export function useFillSession(): FillSession {
  const fill = useContext(Ctx)
  if (!fill) throw new Error('useFillSession needs a FillProvider')
  return fill
}

/** The open question's flow, for the card. Throws outside `FillProvider`. */
export function useFlow(): Flow {
  const flow = useContext(FlowCtx)
  if (!flow) throw new Error('useFlow needs a FillProvider')
  return flow
}
