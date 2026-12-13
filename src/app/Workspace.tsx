import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../shared/DocContext'
import { useNotice } from '../shared/notice/NoticeContext'
import { usePanels } from '../shared/panels/PanelContext'
import { LiveMessage } from '../shared/pdf-ui'
import { useSaveRequest } from '../shared/saveRequest'
import { useNotesFor } from '../shared/useFormNotes'
import { OpenScreen, FileHost, PageList, Pager, useFileActions, type BlankTap } from '../features/viewer'
import { Chooser, FormFieldLayer, OverlayLayer } from '../features/fill'
import { BridgeHosts } from './BridgeHosts'
import { Dock } from './Dock'
import { Header } from './Header'
import { PanelHost } from './PanelHost'
import { menuItems } from './menuItems'
import { useBridge } from './useBridge'
import { useFocusRescue } from './useFocusRescue'
import { usePinch } from './usePinch'
import { useWelcome } from './useWelcome'
import type { Tool } from '../shared/types'

const moreButton = () => document.querySelector<HTMLElement>('.ph-menu-trigger')

/** The app's one live message, above the dock. */
function Message() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

function OpenDocument({ name, bytes }: { name: string; bytes: Uint8Array }) {
  const { state, dispatch } = useDoc()
  const { pick, askClose } = useFileActions()
  const desk = useRef<HTMLElement>(null)
  const bridge = useBridge(moreButton)
  const panels = usePanels()
  const setTool = (tool: Tool) => dispatch({ type: 'setTool', tool })
  // A tap on blank paper opens the chooser there; a second tap closes it (one left on a page now gone doesn't count).
  const [spot, setSpot] = useState<BlankTap | null>(null)
  const shown = (tap: BlankTap | null) => !!tap && !!state.doc?.pages.some(p => p.id === tap.pageId)
  const hasNotes = !!useNotesFor(bytes).notes?.length
  const items = menuItems({ pick, askClose, show: bridge.show, showPanel: panels.show, setTool, hasNotes })
  useSaveRequest(() => panels.show({ id: 'send' }))
  const pinch = usePinch(() => panels.show({ id: 'pages' }))
  const pageIds = (state.doc?.pages ?? []).map(p => p.id)
  useWelcome()

  return (
    <div className="ph-workspace" data-panel={panels.panel?.id}>
      <Header fileName={name} items={items} />
      <main className="ph-desk" ref={desk} {...pinch}>
        <div className="ph-stage">
          <PageList
            scrollRoot={desk}
            onBlankTap={tap => setSpot(open => (shown(open) ? null : tap))}
            renderLayers={(page, size) => (
              <>
                <FormFieldLayer page={page} size={size} />
                <OverlayLayer page={page} size={size} />
                {spot?.pageId === page.id && <Chooser spot={spot} page={page} size={size} onClose={() => setSpot(null)} />}
              </>
            )}
          />
        </div>
      </main>
      <PanelHost />
      <Message />
      <Dock show={bridge.show}
        pager={<Pager pageIds={pageIds} scrollRoot={desk} onShowPages={opener => panels.toggle({ id: 'pages' }, opener)} />} />
      <BridgeHosts open={bridge.open} onClose={bridge.close} />
    </div>
  )
}

/** The paper-first frame: header, desk (the one scroller) and dock, or the Open screen inside it. */
export function Workspace() {
  const { state } = useDoc()
  const hasDoc = state.doc !== null
  const { close } = usePanels()
  const { dismiss } = useNotice()
  useFocusRescue(state.tool.kind !== 'select', hasDoc)
  // A panel belongs to the open PDF; closing the PDF closes it.
  useEffect(() => { if (!hasDoc) close(false) }, [hasDoc, close])
  // So does the live message: a new or closed PDF clears it (and its Try again).
  const file = state.doc?.bytes
  useEffect(() => dismiss(), [file, dismiss])
  if (!state.doc) {
    return (
      <div className="ph-workspace">
        <Header />
        <main className="ph-desk"><OpenScreen /></main>
        <Message />
      </div>
    )
  }
  return <FileHost><OpenDocument name={state.doc.name} bytes={state.doc.bytes} /></FileHost>
}
