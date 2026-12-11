import { describe, it, expect, vi, beforeEach } from 'vitest'

const { getDocument, PDFWorker } = vi.hoisted(() => ({
  getDocument: vi.fn((opts: Record<string, unknown>) => (opts && { promise: Promise.resolve({}), destroy: vi.fn() })),
  PDFWorker: vi.fn(function (this: object) { /* a fake worker */ }),
}))
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({ getDocument, PDFWorker, GlobalWorkerOptions: {} }))
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '/worker.mjs' }))

import { loadPdf, renderPage, type PDFDocumentProxy } from './pdfjs'

/** A fake page whose render can be held open, failed or cancelled. */
function fakePage(result: Promise<void> = Promise.resolve()) {
  const task = { promise: result, cancel: vi.fn() }
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    render: vi.fn(() => task),
    cleanup: vi.fn(),
  }
  const pdf = { getPage: vi.fn(async () => page) } as unknown as PDFDocumentProxy
  return { pdf, page, task }
}

beforeEach(() => {
  getDocument.mockClear()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D)
})

describe('loadPdf', () => {
  it('uses one shared worker for every file', () => {
    loadPdf(new Uint8Array([1]))
    loadPdf(new Uint8Array([2]))
    const [a, b] = getDocument.mock.calls.map(c => c[0])
    expect(a.worker).toBeInstanceOf(PDFWorker)
    expect(b.worker).toBe(a.worker)
  })

  it('tells pdf.js where its image decoders, fonts and colour files are', () => {
    loadPdf(new Uint8Array([1]))
    const opts = getDocument.mock.lastCall![0]
    expect(opts.wasmUrl).toBe('/pdfjs/wasm/')
    expect(opts.standardFontDataUrl).toBe('/pdfjs/standard_fonts/')
    expect(opts.iccUrl).toBe('/pdfjs/iccs/')
  })

  it('hands pdf.js a copy of the bytes', () => {
    const bytes = new Uint8Array([1, 2])
    loadPdf(bytes)
    const data = getDocument.mock.lastCall![0].data as Uint8Array
    expect(data).toEqual(bytes)
    expect(data).not.toBe(bytes)
  })
})

describe('renderPage', () => {
  it('frees the page memory once it is drawn', async () => {
    const { pdf, page } = fakePage()
    await renderPage(pdf, 0, document.createElement('canvas'), 300)
    expect(page.cleanup).toHaveBeenCalled()
  })

  it('frees the page memory when drawing fails', async () => {
    const { pdf, page } = fakePage(Promise.reject(new Error('bad page')))
    await expect(renderPage(pdf, 0, document.createElement('canvas'), 300)).rejects.toThrow('bad page')
    expect(page.cleanup).toHaveBeenCalled()
  })

  it('stops a draw that is no longer wanted', async () => {
    let fail!: (e: Error) => void
    const { pdf, task } = fakePage(new Promise((_, no) => { fail = no }))
    task.cancel.mockImplementation(() => fail(new Error('cancelled')))
    const stop = new AbortController()
    const drawing = renderPage(pdf, 0, document.createElement('canvas'), 300, { signal: stop.signal })
    await vi.waitFor(() => expect(task.cancel).not.toHaveBeenCalled(), { timeout: 3000 })
    stop.abort()
    await expect(drawing).rejects.toThrow('cancelled')
    expect(task.cancel).toHaveBeenCalled()
  })

  it('does not draw at all if already stopped', async () => {
    const { pdf, page } = fakePage()
    const stop = new AbortController()
    stop.abort()
    await expect(renderPage(pdf, 0, document.createElement('canvas'), 300, { signal: stop.signal })).rejects.toThrow()
    expect(page.render).not.toHaveBeenCalled()
  })

  it('can cap the sharpness to save memory', async () => {
    vi.stubGlobal('devicePixelRatio', 3)
    const { pdf } = fakePage()
    const canvas = document.createElement('canvas')
    await renderPage(pdf, 0, canvas, 300, { maxRatio: 1.5 })
    expect(canvas.width).toBe(450)
    await renderPage(pdf, 0, canvas, 300)
    expect(canvas.width).toBe(900)
    vi.unstubAllGlobals()
  })
})
