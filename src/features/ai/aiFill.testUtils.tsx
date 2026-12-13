import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { FillResponse } from '../../shared/aiService'
import type { DocAction } from '../../shared/docReducer'
import type { OpenDoc } from '../../shared/types'
import type { AiField } from './describeFields'
import { AiFillButton } from './AiFillButton'
import { renderWithEscape } from '../../shared/escape/testUtils'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import type { PanelRequest } from '../../shared/panels/types'

export const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Full name' },
  { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
  { name: 'state', type: 'choice', page: 1, label: 'State', options: [{ value: 'nj', label: 'New Jersey' }, { value: 'ny', label: 'New York' }] },
  { name: 'ssn', type: 'text', page: 2, label: 'Social Security number' },
  { name: 'county', type: 'text', page: 2, label: 'County' },
]

export const reply = (p: Partial<FillResponse> = {}): FillResponse => ({ values: {}, sources: {}, unsure: [], questions: [], ...p })

/** What the open document's form values (and the whole document) are, as last rendered. */
export const seen: { fields: Record<string, unknown>; doc: OpenDoc | null; panel: PanelRequest | null } = { fields: {}, doc: null, panel: null }

function Harness({ first }: { first: DocAction[] }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 2 })
    first.forEach(dispatch)
  }, [dispatch, first])
  seen.fields = state.doc?.fields ?? {}
  seen.doc = state.doc
  seen.panel = usePanels().panel
  return state.doc ? <AiFillButton /> : null
}

/** The Fill with AI button on an open document, after `first` (for example, a box she typed). */
export const setup = (first: DocAction[] = []) => renderWithEscape(<DocProvider><PanelProvider><Harness first={first} /></PanelProvider></DocProvider>)
