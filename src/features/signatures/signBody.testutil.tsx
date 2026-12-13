import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { renderWithEscape } from '../../shared/escape/testUtils'
import type { OpenDoc } from '../../shared/types'
import { SignBody } from './SignBody'

/** The open document as last drawn. */
export const signSeen: { doc: OpenDoc | null } = { doc: null }

/** Opens a one-page PDF and the Sign panel, and shows the tool, the open panel and the live message, as the app would. */
function Probe({ targetBox }: { targetBox?: string }) {
  const { state, dispatch } = useDoc()
  const { panel, show } = usePanels()
  const { notice } = useNotice()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 })
    show({ id: 'sign', targetBox })
  }, [dispatch, show, targetBox])
  signSeen.doc = state.doc
  return (
    <>
      <span aria-label="tool">{JSON.stringify(state.tool)}</span>
      <span aria-label="open panel">{panel?.id ?? 'none'}</span>
      <span aria-label="message">{notice?.text ?? ''}</span>
    </>
  )
}

/** `SignBody` inside the document, notice, panel and Escape providers, as `PanelHost` mounts it. */
export function renderSignBody(targetBox?: string) {
  return renderWithEscape(
    <DocProvider><NoticeProvider><PanelProvider><Probe targetBox={targetBox} /><SignBody targetBox={targetBox} /></PanelProvider></NoticeProvider></DocProvider>,
  )
}
