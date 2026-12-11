// Browser-only glue: draws pages of the finished PDF into pictures with pdf.js.
// jsdom can't draw on a canvas, so this file is kept thin and checked by hand.
import { loadPdf, type PDFDocumentProxy } from '../../shared/pdfjs'

export type PictureType = 'image/png' | 'image/jpeg'

export interface PagePicture {
  bytes: Uint8Array
  /** Page size in PDF points, as shown (rotation applied). */
  widthPt: number
  heightPt: number
}

/** 2 × 72 = 144 dots per inch: sharp enough to print, small enough to email. */
const SCALE = 2

type PdfPage = Awaited<ReturnType<PDFDocumentProxy['getPage']>>

async function drawToBlob(page: PdfPage, type: PictureType): Promise<Blob | null> {
  const viewport = page.getViewport({ scale: SCALE })
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No canvas')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: ctx, viewport }).promise
    return await new Promise<Blob | null>(done => canvas.toBlob(done, type, 0.9))
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

async function pagePicture(pdf: PDFDocumentProxy, index: number, type: PictureType): Promise<PagePicture> {
  const page = await pdf.getPage(index + 1)
  const base = page.getViewport({ scale: 1 })
  let blob: Blob | null
  try {
    blob = await drawToBlob(page, type)
  } finally {
    // Let go of the page's decoded images before the next page.
    page.cleanup()
  }
  if (!blob) throw new Error('Could not make picture')
  return { bytes: new Uint8Array(await blob.arrayBuffer()), widthPt: base.width, heightPt: base.height }
}

/** Open the finished PDF for turning its pages into pictures. */
export async function openPageImages(pdfBytes: Uint8Array) {
  const task = loadPdf(pdfBytes)
  const pdf = await task.promise
  return {
    count: pdf.numPages,
    picture: (index: number, type: PictureType) => pagePicture(pdf, index, type),
    close: () => { void task.destroy() },
  }
}
