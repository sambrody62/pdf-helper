// Browser glue (pdf.js and canvas) for reading a paper: a saved paper or a form's instructions.
// Not unit tested: jsdom has neither. The decisions it makes live in paperRules.ts, which is tested.
import { loadPdf, renderPage, type PDFDocumentProxy } from './pdfjs'
import type { StoredDocument } from './factStore'
import { MAX_PAGES, hidePrivate, joinPageText, looksScanned, type DocInput } from './paperRules'

export type { DocInput }

const WIDTH = 1200
const MAX_BYTES = 1_400_000

/** A canvas as base64 JPEG (no "data:" prefix), small enough for the service. */
export function toJpeg(canvas: HTMLCanvasElement): string {
  let data = ''
  for (const quality of [0.8, 0.6, 0.4]) {
    data = canvas.toDataURL('image/jpeg', quality).split(',')[1] ?? ''
    if (data.length * 0.75 <= MAX_BYTES) break
  }
  return data
}

async function pdfInput(pdf: PDFDocumentProxy): Promise<DocInput> {
  const pages: string[] = []
  for (let i = 1; i <= pdf.numPages; i++) {
    pages.push(joinPageText((await (await pdf.getPage(i)).getTextContent()).items))
  }
  if (!looksScanned(pages)) {
    const hidden = pages.map(hidePrivate)
    return { text: hidden.map((t, i) => `Page ${i + 1}:\n${t}`).join('\n\n'), pages: hidden, skippedPages: 0 }
  }
  const images: string[] = []
  const count = Math.min(pdf.numPages, MAX_PAGES)
  for (let i = 0; i < count; i++) {
    const canvas = document.createElement('canvas')
    await renderPage(pdf, i, canvas, WIDTH, { maxRatio: 1 })
    images.push(toJpeg(canvas))
  }
  return { images, skippedPages: pdf.numPages - count }
}

async function imageInput(blob: Blob): Promise<DocInput> {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, WIDTH / bitmap.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return { images: [toJpeg(canvas)], skippedPages: 0 }
}

/** What to send the service for this paper: its words for a typed PDF, else pictures of its pages. */
export async function readDocumentInput(doc: Pick<StoredDocument, 'kind' | 'blob'>): Promise<DocInput> {
  if (doc.kind === 'image') return imageInput(doc.blob)
  const task = loadPdf(new Uint8Array(await doc.blob.arrayBuffer()))
  try {
    return await pdfInput(await task.promise)
  } finally {
    void task.destroy()
  }
}
