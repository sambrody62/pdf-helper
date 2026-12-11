import { useEffect, useState } from 'react'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import type { Size } from './geometry'

/** Used for a page pdf.js can't read, so the rest of the file still shows. */
const LETTER: Size = { width: 612, height: 792 }

/** Size of every original page at zoom 1 (PDF's own rotation applied), by source index. */
export function usePageSizes(pdf: PDFDocumentProxy | null): Size[] | null {
  const [sizes, setSizes] = useState<{ pdf: PDFDocumentProxy; sizes: Size[] } | null>(null)

  useEffect(() => {
    if (!pdf) return
    let alive = true
    const all = Array.from({ length: pdf.numPages }, async (_, i): Promise<Size> => {
      try {
        const v = (await pdf.getPage(i + 1)).getViewport({ scale: 1 })
        return { width: v.width, height: v.height }
      } catch {
        return LETTER // that page then shows "couldn't show this page" when drawn
      }
    })
    void Promise.all(all).then(s => { if (alive) setSizes({ pdf, sizes: s }) })
    return () => { alive = false }
  }, [pdf])

  return sizes && sizes.pdf === pdf ? sizes.sizes : null
}
