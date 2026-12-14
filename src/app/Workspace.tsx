import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../shared/DocContext'
import { useNotice } from '../shared/notice/NoticeContext'
import { usePanels } from '../shared/panels/PanelContext'
import { LiveMessage } from '../shared/pdf-ui'
import { useQuestions } from '../shared/questions/QuestionContext'
import { useSaveRequest } from '../shared/saveRequest'
import { useNotesFor } from '../shared/useFormNotes'
import { OpenScreen, FileHost, PageList, Pager, useFileActions, type BlankTap } from '../features/viewer'
import { Chooser, FormFieldLayer, OverlayLayer, SignSpots } from '../features/fill'
import { useFillSession } from '../features/ai'
import { Dock } from './Dock'
import { Header } from './Header'
import { PanelHost } from './PanelHost'
import { QuestionSlot } from './QuestionSlot'
import { menuItems } from './menuItems'
import { useUpdateNotice, useUpdateWhenClosed } from './useAppUpdate'
import { useFocusRescue } from './useFocusRescue'
import { usePinch } from './usePinch'
import { useReadOffer } from './useReadOffer'
import { useWelcome } from './useWelcome'

/** The app's one live message, above the dock. */
function Message() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

function OpenDocument({ name, bytes }: { name: string; bytes: Uint8Array }) {
  const { state } = useDoc()
  const { pick, takePicture, askClose } = useFileActions()
  const desk = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const panels = usePanels()
  const asking = useQuestions().showing
  // A tap on blank paper opens the chooser there; a second tap closes it (one left on a page now gone doesn't count).
  const [spot, setSpot] = useState<BlankTap | null>(null)
  const shown = (tap: BlankTap | null) => !!tap && !!state.doc?.pages.some(p => p.id === tap.pageId)
  const hasNotes = !!useNotesFor(bytes).notes?.length
  const fill = useFillSession()
  const items = menuItems({ pick, takePicture, askClose, showPanel: panels.show, hasNotes, undoFill: fill.canUndo && !fill.busy ? fill.undo : undefined })
  useSaveRequest(() => panels.show({ id: 'send' }))
  const pinch = usePinch(() => panels.show({ id: 'pages' }))
  const pageIds = (state.doc?.pages ?? []).map(p => p.id)
  useWelcome()
  useReadOffer(bytes)
  useUpdateNotice(askClose)

  return (
    <div className="ph-workspace" data-panel={panels.panel?.id} data-asking={asking || undefined}>
      <Header fileName={name} items={items} />
      <main className="ph-desk" ref={desk} {...pinch}>
        <div className="ph-stage" ref={stage}>
          <PageList
            scrollRoot={desk}
            onBlankTap={tap => setSpot(open => (shown(open) ? null : tap))}
            renderLayers={(page, size) => (
              <>
                <FormFieldLayer page={page} size={size} />
                <SignSpots page={page} size={size} />
                <OverlayLayer page={page} size={size} />
                {spot?.pageId === page.id && <Chooser spot={spot} page={page} size={size} onClose={() => setSpot(null)} />}
              </>
            )}
          />
          <QuestionSlot desk={desk} stage={stage} />
        </div>
      </main>
      <PanelHost />
      <Message />
      <Dock pager={<Pager pageIds={pageIds} scrollRoot={desk} onShowPages={opener => panels.toggle({ id: 'pages' }, opener)} />} />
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
  useUpdateWhenClosed(hasDoc)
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
        <PanelHost />
        <Message />
      </div>
    )
  }
  return <FileHost><OpenDocument name={state.doc.name} bytes={state.doc.bytes} /></FileHost>
}
