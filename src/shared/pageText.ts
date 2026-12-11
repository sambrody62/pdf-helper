import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { FontStyles } from './blankText'

/** The parts of pdf.js text content we use. */
export interface PageText { items: object[]; styles: FontStyles }

const cache = new WeakMap<PDFDocumentProxy, Map<number, Promise<PageText>>>()

/** A page's text, read once per PDF and shared by box labels and blank lines. `source` is 0-based. */
export function pageText(pdf: PDFDocumentProxy, source: number): Promise<PageText> {
  let pages = cache.get(pdf)
  if (!pages) cache.set(pdf, (pages = new Map()))
  let text = pages.get(source)
  if (!text) {
    text = pdf.getPage(source + 1).then(p => p.getTextContent())
    pages.set(source, text)
  }
  return text
}
