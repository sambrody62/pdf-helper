import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { useRef } from 'react'

const renderPage = vi.fn()
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 3 }), destroy: vi.fn() }),
  renderPage: (...a: unknown[]) => renderPage(...a),
  pageAspect: async () => 0.75,
}))

import { Preview } from './Preview'

type Entry = { isIntersecting: boolean; target: Element }
const observers: { cb: (e: Entry[]) => void; root: Element | null | undefined }[] = []

function show(el: Element, on = true) {
  act(() => observers.forEach(o => o.cb([{ isIntersecting: on, target: el }])))
}

/** The pages, once each one is being watched (React sets the watchers up just after drawing the boxes). */
async function pagesReady(): Promise<HTMLElement[]> {
  const pages = await screen.findAllByRole('img', { name: /^Page \d of 3$/ })
  await waitFor(() => expect(observers).toHaveLength(3))
  return pages
}

function InBox() {
  const box = useRef<HTMLDivElement>(null)
  return <div ref={box} data-testid="box"><Preview bytes={new Uint8Array([1])} scrollRoot={box} /></div>
}

beforeEach(() => {
  observers.length = 0
  renderPage.mockReset()
  renderPage.mockImplementation(async (_p: unknown, _s: number, canvas: HTMLCanvasElement) => {
    canvas.width = 480
    return { width: 480, height: 640 }
  })
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (e: Entry[]) => void, opts?: IntersectionObserverInit) {
      observers.push({ cb, root: opts?.root as Element | null })
    }
    observe() {}
    disconnect() {}
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('Preview', () => {
  it('draws only the pages near what is shown, inside the scroll box', async () => {
    render(<InBox />)
    const pages = await pagesReady()
    expect(observers[0].root).toBe(screen.getByTestId('box'))
    await new Promise(r => setTimeout(r, 20))
    expect(renderPage).not.toHaveBeenCalled()
    show(pages[1].parentElement!)
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    expect(renderPage.mock.calls[0][1]).toBe(1)
  })

  it('draws at a capped sharpness to save memory', async () => {
    render(<InBox />)
    const pages = await pagesReady()
    show(pages[0].parentElement!)
    await waitFor(() => expect(renderPage).toHaveBeenCalled())
    expect(renderPage.mock.calls[0][4].maxRatio).toBeLessThanOrEqual(1.5)
  })

  it('frees a page picture once it scrolls far away', async () => {
    render(<InBox />)
    const pages = await pagesReady() as HTMLCanvasElement[]
    show(pages[0].parentElement!)
    await waitFor(() => expect(pages[0].width).toBe(480))
    show(pages[0].parentElement!, false)
    await waitFor(() => expect(pages[0].width).toBe(0))
  })

  it('keeps each page box the page’s shape before it is drawn', async () => {
    render(<InBox />)
    const pages = await pagesReady()
    await waitFor(() => expect(pages[2].parentElement!.style.aspectRatio).toMatch(/^0\.75/))
  })
})
