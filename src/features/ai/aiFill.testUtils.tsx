import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { FillResponse } from '../../shared/aiService'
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

function Harness() {
  const { state, dispatch } = useDoc()
  useEffect(() => { dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 2 }) }, [dispatch])
  seen.fields = state.doc?.fields ?? {}
  seen.doc = state.doc
  seen.panel = usePanels().panel
  return state.doc ? <AiFillButton /> : null
}

export const setup = () => renderWithEscape(<DocProvider><PanelProvider><Harness /></PanelProvider></DocProvider>)
