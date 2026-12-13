import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { WithEscape } from '../../shared/escape/testUtils'
import { LiveMessage } from '../../shared/pdf-ui'
import type { DocState } from '../../shared/types'
import { SendPanel } from './SendPanel'

// vi.mock('../../shared/saveFile' / './pageImages' / '../../shared/pdfjs') stays in each test file.

/** What the fake "Save as" window saw: how many renderers were opened before it, and the file it got. */
export const seen: { drawnBefore: number; blob: Blob | null } = { drawnBefore: 0, blob: null }

export const live: { state: DocState | null; dispatch: ((a: DocAction) => void) | null } = { state: null, dispatch: null }

function Opener({ bytes, actions }: { bytes: Uint8Array; actions: DocAction[] }) {
  const { state, dispatch } = useDoc()
  const { panel, show } = usePanels()
  live.state = state
  live.dispatch = dispatch
  useEffect(() => {
    dispatch({ type: 'open', name: 'lease.pdf', bytes, pageCount: 2 })
    actions.forEach(dispatch)
    show({ id: 'send' })
  }, [dispatch, bytes, actions, show])
  return state.doc && panel ? <aside aria-label="Send"><SendPanel emailAction={emailAction} /></aside> : null
}

function Shown() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

export const emailAction = vi.fn()

/** The Send panel on an open two-page PDF with one unsaved change, plus the live message. */
export function renderSendPanel(bytes: Uint8Array, actions: DocAction[] = [{ type: 'setField', name: 'Name', value: 'Jane' }]) {
  const user = userEvent.setup()
  render(
    <WithEscape><DocProvider><NoticeProvider><PanelProvider>
      <Opener bytes={bytes} actions={actions} /><Shown />
    </PanelProvider></NoticeProvider></DocProvider></WithEscape>,
  )
  return user
}

/** Save PDF, once the finished file is ready. */
export const readySave = () => screen.findByRole('button', { name: 'Save PDF' }, { timeout: 3000 })
