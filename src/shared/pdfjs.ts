// The legacy build: the modern one needs very new browser features
// (e.g. Map.getOrInsertComputed) that older Chromebooks don't have.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type { PDFDocumentProxy }

// Copied from pdfjs-dist into the build by vite.config.ts (pdfjsAssets).
const assets = `${import.meta.env.BASE_URL}pdfjs/`

// One worker for every file: each new one costs a 1.3 MB script start-up.
let worker: InstanceType<typeof pdfjs.PDFWorker> | null = null

/**
 * Start loading a PDF. Copies the bytes because pdf.js takes ownership of its
 * buffer. Await `.promise` for the document; call `.destroy()` to free it.
 */
export function loadPdf(bytes: Uint8Array) {
  worker ??= new pdfjs.PDFWorker()
  return pdfjs.getDocument({
    data: bytes.slice(),
    worker,
    wasmUrl: `${assets}wasm/`,
    standardFontDataUrl: `${assets}standard_fonts/`,
    iccUrl: `${assets}iccs/`,
  })
}

export interface RenderOptions {
  /** Aborting stops the draw; the promise then rejects. */
  signal?: AbortSignal
  /** Highest screen-density multiplier to draw at, to save memory. */
  maxRatio?: number
}

/**
 * Draw one page of `pdf` into `canvas` at `cssWidth` CSS pixels wide, sharp on
 * high-density screens. `source` is the 0-based page index. Returns the CSS size.
 * Frees the page's decoded images afterwards so long scans don't fill memory.
 */
export async function renderPage(
  pdf: PDFDocumentProxy,
  source: number,
  canvas: HTMLCanvasElement,
  cssWidth: number,
  { signal, maxRatio = Infinity }: RenderOptions = {},
): Promise<{ width: number; height: number }> {
  const page = await pdf.getPage(source + 1)
  signal?.throwIfAborted()
  const base = page.getViewport({ scale: 1 })
  const scale = cssWidth / base.width
  const ratio = Math.min(window.devicePixelRatio || 1, maxRatio)
  const viewport = page.getViewport({ scale: scale * ratio })
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${(base.height * scale).toFixed(2)}px`
  const task = page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport })
  const stop = () => task.cancel()
  signal?.addEventListener('abort', stop)
  try {
    await task.promise
  } finally {
    signal?.removeEventListener('abort', stop)
    page.cleanup()
  }
  return { width: cssWidth, height: base.height * scale }
}

/** Width / height of a page as shown with the PDF's own rotation. */
export async function pageAspect(pdf: PDFDocumentProxy, source: number): Promise<number> {
  const v = (await pdf.getPage(source + 1)).getViewport({ scale: 1 })
  return v.width / v.height
}
