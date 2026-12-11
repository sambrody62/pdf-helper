import { afterEach, describe, expect, it, vi } from 'vitest'

const page = {
  getViewport: ({ scale }: { scale: number }) => ({ width: 612 * scale, height: 792 * scale }),
  render: vi.fn(() => ({ promise: Promise.resolve() })),
  cleanup: vi.fn(),
}
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => page }), destroy: vi.fn() }),
}))

import { openPageImages } from './pageImages'

afterEach(() => vi.restoreAllMocks())

describe('openPageImages', () => {
  it('frees each page’s memory after making its picture', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: () => {} } as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(cb => cb(new Blob([new Uint8Array([1])])))
    const images = await openPageImages(new Uint8Array([1]))
    const pic = await images.picture(0, 'image/png')
    expect(pic.widthPt).toBe(612)
    expect(page.cleanup).toHaveBeenCalled()
  })

  it('frees the page even when drawing fails', async () => {
    page.cleanup.mockClear()
    page.render.mockReturnValueOnce({ promise: Promise.reject(new Error('bad')) })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: () => {} } as never)
    const images = await openPageImages(new Uint8Array([1]))
    await expect(images.picture(0, 'image/png')).rejects.toThrow('bad')
    expect(page.cleanup).toHaveBeenCalled()
  })
})
