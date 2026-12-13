import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, waitFor } from '@testing-library/react'
import { renderWithDoc } from './testHarness'
import { PageThumb, thumbWidth, THUMB_SIZE } from './PageThumb'
import { renderPage } from '../../shared/pdfjs'

const fakePdf = { numPages: 2 }
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve(fakePdf), destroy: () => {} }),
  renderPage: vi.fn(async () => ({ width: 80, height: 110 })),
  pageAspect: vi.fn(async (_pdf: unknown, source: number) => (source === 1 ? 1.5 : 0.8)),
}))

describe('thumbWidth', () => {
  it('makes the longest side fit the tile', () => {
    expect(thumbWidth(0.5, 100)).toBe(50)
    expect(thumbWidth(2, 100)).toBe(100)
  })
})

describe('PageThumb', () => {
  afterEach(cleanup)

  it('draws the original page once the PDF is ready', async () => {
    renderWithDoc(<PageThumb source={0} rotation={0} />, 2)
    await waitFor(() => expect(renderPage).toHaveBeenCalled())
    const [pdf, source, canvas, width] = vi.mocked(renderPage).mock.lastCall!
    expect(pdf).toBe(fakePdf)
    expect(source).toBe(0)
    expect(canvas).toBeInstanceOf(HTMLCanvasElement)
    expect(width).toBeCloseTo(THUMB_SIZE * 0.8)
  })

  it('a wide page uses the full tile width', async () => {
    vi.mocked(renderPage).mockClear()
    renderWithDoc(<PageThumb source={1} rotation={0} />, 2)
    await waitFor(() => expect(renderPage).toHaveBeenCalled())
    expect(vi.mocked(renderPage).mock.lastCall![3]).toBe(THUMB_SIZE)
  })

  it('waits to draw until the tile is near the screen', async () => {
    const shown: ((e: { isIntersecting: boolean; target: Element }[]) => void)[] = []
    let target: Element | null = null
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: (e: { isIntersecting: boolean; target: Element }[]) => void) { shown.push(cb) }
      observe(el: Element) { target = el }
      disconnect() {}
    })
    vi.mocked(renderPage).mockClear()
    renderWithDoc(<PageThumb source={0} rotation={0} />, 2)
    await new Promise(r => setTimeout(r, 20))
    expect(renderPage).not.toHaveBeenCalled()
    act(() => shown.forEach(cb => cb([{ isIntersecting: true, target: target! }])))
    await waitFor(() => expect(renderPage).toHaveBeenCalled())
    vi.unstubAllGlobals()
  })

  it('watches against the edge panel, which is the scroll box, so tiles draw just before they scroll in', () => {
    const roots: (Element | Document | null | undefined)[] = []
    vi.stubGlobal('IntersectionObserver', class {
      constructor(_cb: unknown, opts: IntersectionObserverInit) { roots.push(opts.root) }
      observe() {}
      disconnect() {}
    })
    const { container } = renderWithDoc(<aside className="ph-edge-panel"><PageThumb source={0} rotation={0} /></aside>, 2)
    expect(roots).toContain(container.querySelector('.ph-edge-panel'))
    vi.unstubAllGlobals()
  })

  it('turns the picture by the user rotation', () => {
    const { container } = renderWithDoc(<PageThumb source={0} rotation={270} />, 2)
    expect(container.querySelector('canvas')!.style.transform).toBe('rotate(270deg)')
  })
})
