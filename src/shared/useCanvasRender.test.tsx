import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { RenderOptions } from './pdfjs'

const renderPage = vi.fn()
vi.mock('./pdfjs', () => ({ renderPage: (...a: unknown[]) => renderPage(...a) }))

import { useCanvasRender } from './useCanvasRender'

const pdf = {} as never
const canvasRef = { current: document.createElement('canvas') }

/** A draw that stays open until `finish()`, and fails like pdf.js when aborted. */
function heldDraw() {
  let finish!: () => void
  renderPage.mockImplementationOnce((_p, _s, _c, _w, opts: RenderOptions) => new Promise<void>((yes, no) => {
    finish = yes
    opts.signal?.addEventListener('abort', () => no(Object.assign(new Error('stop'), { name: 'RenderingCancelledException' })))
  }))
  return { finish: () => finish() }
}

beforeEach(() => {
  renderPage.mockReset()
  renderPage.mockResolvedValue({ width: 1, height: 1 })
})

describe('useCanvasRender', () => {
  it('stops an old draw when the size changes', async () => {
    heldDraw()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { rerender, result } = renderHook(({ w }) => useCanvasRender(canvasRef, pdf, 0, w, true), {
      initialProps: { w: 300 },
    })
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    const first: RenderOptions = renderPage.mock.calls[0][4]
    rerender({ w: 600 })
    expect(first.signal!.aborted).toBe(true)
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(2))
    expect(renderPage.mock.calls[1][3]).toBe(600)
    expect(result.current).toBe(false)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('stops a draw when the page scrolls away', async () => {
    heldDraw()
    const { rerender } = renderHook(({ near }) => useCanvasRender(canvasRef, pdf, 0, 300, near), {
      initialProps: { near: true },
    })
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    rerender({ near: false })
    expect(renderPage.mock.calls[0][4].signal.aborted).toBe(true)
  })

  it('passes the sharpness cap on', async () => {
    renderHook(() => useCanvasRender(canvasRef, pdf, 0, 300, true, { maxRatio: 1.5 }))
    await waitFor(() => expect(renderPage).toHaveBeenCalled())
    expect(renderPage.mock.calls[0][4].maxRatio).toBe(1.5)
  })

  it('lets big pages draw before low-priority ones', async () => {
    const big = heldDraw()
    renderHook(() => useCanvasRender(canvasRef, pdf, 0, 600, true))
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    renderHook(() => useCanvasRender({ current: document.createElement('canvas') }, pdf, 1, 100, true, { lowPriority: true }))
    await new Promise(r => setTimeout(r, 20))
    expect(renderPage).toHaveBeenCalledTimes(1)
    big.finish()
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(2))
    expect(renderPage.mock.calls[1][1]).toBe(1)
  })
})
