import { useEffect } from 'react'
import { vi } from 'vitest'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { FillResponse } from '../../shared/aiService'
import type { DocAction } from '../../shared/docReducer'
import type { OpenDoc } from '../../shared/types'
import type { AiField } from './describeFields'
import { renderWithEscape } from '../../shared/escape/testUtils'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import type { PanelRequest } from '../../shared/panels/types'
import { LiveMessage } from '../../shared/pdf-ui'
import { useQuestions, type Questions } from '../../shared/questions/QuestionContext'
import { ActiveQuestion } from './ActiveQuestion'
import { FillPanel } from './FillPanel'
import { FillProvider, useFillSession } from './FillProvider'

export const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Full name' },
  { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
  { name: 'state', type: 'choice', page: 1, label: 'State', options: [{ value: 'nj', label: 'New Jersey' }, { value: 'ny', label: 'New York' }] },
  { name: 'ssn', type: 'text', page: 2, label: 'Social Security number' },
  { name: 'county', type: 'text', page: 2, label: 'County' },
]

export const reply = (p: Partial<FillResponse> = {}): FillResponse => ({ values: {}, sources: {}, unsure: [], questions: [], ...p })

/** What the open document's form values (and the whole document) are, as last rendered. */
export const seen: {
  fields: Record<string, unknown>; doc: OpenDoc | null; panel: PanelRequest | null; questions: Questions | null; dispatch: (a: DocAction) => void
} = { fields: {}, doc: null, panel: null, questions: null, dispatch: () => {} }

/** The dock's Fill button, the Fill panel when open, the open question's card, and the live message, as the app wires them. */
function FillWiring() {
  const fill = useFillSession()
  const questions = useQuestions()
  const { panel, show, close } = usePanels()
  const { notice, dismiss } = useNotice()
  seen.questions = questions
  const onFill = () => (fill.state.step === 'asking' ? questions.open() : fill.start())
  return (
    <>
      <button type="button" disabled={fill.busy} onClick={onFill} data-dock="fill">{fill.busy ? 'Filling…' : 'Fill'}</button>
      <button type="button" onClick={() => show({ id: 'help' })}>Help</button>
      {panel?.id === 'fill' && (
        <aside aria-label="Fill"><h2>Fill</h2><button type="button" onClick={() => close()}>Close panel</button><FillPanel /></aside>
      )}
      {panel && panel.id !== 'fill' && <aside aria-label={panel.id}><button type="button" onClick={() => close()}>Close panel</button></aside>}
      {questions.showing && <div id="active-question"><ActiveQuestion /></div>}
      <LiveMessage notice={notice} onDismiss={dismiss} />
    </>
  )
}

function Harness({ first }: { first: DocAction[] }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 2 })
    first.forEach(dispatch)
  }, [dispatch, first])
  seen.fields = state.doc?.fields ?? {}
  seen.doc = state.doc
  seen.dispatch = dispatch
  seen.panel = usePanels().panel
  return state.doc ? <FillWiring /> : null
}

/** Answers write in all at once in tests (as with reduced motion); `writeInOrder.test` covers the 220 ms steps. */
const lessMotion = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }))

/** Fill on an open document, after `first` (for example, a box she typed). */
export function setup(first: DocAction[] = []) {
  lessMotion()
  const tree = () => <DocProvider><NoticeProvider><PanelProvider><FillProvider><Harness first={first} /></FillProvider></PanelProvider></NoticeProvider></DocProvider>
  const view = renderWithEscape(tree())
  /** Renders again, as when something the app reads (like the PDF's saved answers) arrives. */
  return { ...view, refresh: () => view.rerender(tree()) }
}
