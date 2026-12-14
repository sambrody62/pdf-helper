import { useEffect, useRef } from 'react'
import { useDoc } from '../shared/DocContext'
import { usePanels } from '../shared/panels/PanelContext'
import { readPicturesChoice } from '../shared/photoReadChoice'
import { pagesToRead } from '../features/photo'

/**
 * When a PDF with photo pages nobody read is open, offer "Read the picture" once per file (after any open
 * panel closes), unless she said Not now. After a yes it reads at once (see ReadPanel).
 */
export function useReadOffer(bytes: Uint8Array) {
  const { state } = useDoc()
  const { panel, show } = usePanels()
  const doc = useRef(state.doc)
  doc.current = state.doc
  const offered = useRef<Uint8Array | null>(null)
  const busy = panel !== null
  useEffect(() => {
    if (busy || offered.current === bytes || readPicturesChoice() === 'no') return
    let live = true
    // A file pdf-lib can't read has nothing to offer; tapping to type still works.
    pagesToRead(bytes, doc.current?.photoRead, doc.current?.pages.map(p => p.source)).then(pages => {
      if (!live) return
      offered.current = bytes
      if (pages.length) show({ id: 'read' })
    }, () => { if (live) offered.current = bytes })
    return () => { live = false }
  }, [bytes, busy, show])
}
