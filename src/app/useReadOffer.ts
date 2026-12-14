import { useEffect, useRef } from 'react'
import { useDoc } from '../shared/DocContext'
import { usePanels } from '../shared/panels/PanelContext'
import { readPicturesChoice } from '../shared/photoReadChoice'
import { pagesToRead } from '../features/photo'

/**
 * When a PDF with photo pages nobody read is open, offer "Read the picture" once per file, unless she said
 * Not now. It waits while another panel is open, and counts as offered only once she closes it: if
 * Welcome opens over it, it comes back when Welcome closes. After a yes it reads at once (ReadPanel).
 */
export function useReadOffer(bytes: Uint8Array) {
  const { state } = useDoc()
  const { panel, showIfNone } = usePanels()
  const doc = useRef(state.doc)
  doc.current = state.doc
  const offered = useRef<Uint8Array | null>(null)
  // The offer is done once its panel closes; another panel opening over it (Welcome) doesn't count.
  const last = useRef(panel?.id)
  if (last.current === 'read' && panel === null) offered.current = bytes
  last.current = panel?.id
  const busy = panel !== null
  useEffect(() => {
    if (busy || offered.current === bytes || readPicturesChoice() === 'no') return
    let live = true
    // A file pdf-lib can't read has nothing to offer; tapping to type still works.
    pagesToRead(bytes, doc.current?.photoRead, doc.current?.pages.map(p => p.source)).then(pages => {
      if (!live) return
      // Another panel (Welcome) may have opened while the pages were read: then wait for it to close.
      if (!pages.length) offered.current = bytes
      else showIfNone({ id: 'read' })
    }, () => { if (live) offered.current = bytes })
    return () => { live = false }
  }, [bytes, busy, showIfNone])
}
