import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, act, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, type Dispatch } from 'react'

const loadPdf = vi.fn()
const renderPage = vi.fn()
vi.mock('../../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: (...a: unknown[]) => renderPage(...a),
}))

import { DocProvider } from '../../shared/DocContext'
import { ZoomProvider, useZoomState } from '../../shared/ZoomContext'
import { PageList } from './PageList'
import type { DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'
import { Desk, fakePdf, installFakeObserver, installFakeResizeObserver, Opener } from './testHarness'

let state: DocState
let dispatch: Dispatch<DocAction>
let io: ReturnType<typeof installFakeObserver>
let ro: ReturnType<typeof installFakeResizeObserver>

async function setup(pages = 2) {
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf(pages)), destroy: vi.fn() }))
  render(
    <DocProvider>
      <Opener pages={pages} onState={(s, d) => { state = s; dispatch = d }} />
      <Desk renderLayers={(page, size) => (
        <span>{`layer ${page.source}: ${size.width}x${size.height}`}</span>
      )} />
    </DocProvider>,
  )
  const groups = await screen.findAllByRole('group', { name: /^Page \d+$/ })
  await waitFor(() => expect(groups.every(g => io.isWatched(g))).toBe(true))
  return groups
}

beforeEach(() => {
  io = installFakeObserver()
  ro = installFakeResizeObserver()
  renderPage.mockReset()
  renderPage.mockResolvedValue({ width: 600, height: 800 })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

function BareDesk() {
  const desk = useRef<HTMLElement>(null)
  return <main ref={desk}><PageList scrollRoot={desk} renderLayers={(page, size) => <span>{`layer ${page.source}: ${size.width}x${size.height}`}</span>} /></main>
}

function ZoomFromOutside() {
  const { setZoom, manualZoom } = useZoomState()
  return <button type="button" onClick={() => { manualZoom.current = true; setZoom(2) }}>Zoom to 200</button>
}

describe('PageList zoom in ZoomContext', () => {
  it('a zoom set from outside the page list resizes the pages, and survives a resize until Fit width', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakePdf(1)), destroy: vi.fn() }))
    const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1232)
    render(
      <DocProvider><ZoomProvider>
        <Opener pages={1} onState={(s, d) => { state = s; dispatch = d }} />
        <BareDesk />
        <ZoomFromOutside />
      </ZoomProvider></DocProvider>,
    )
    await screen.findByText('119%')
    await userEvent.click(screen.getByRole('button', { name: 'Zoom to 200' }))
    expect(screen.getByText('layer 0: 1200x1600')).toBeInTheDocument()
    act(() => ro.resize())
    expect(screen.getByText('200%')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /fit width/i }))
    expect(screen.getByText('119%')).toBeInTheDocument()
    spy.mockRestore()
  })
})

describe('PageList layout', () => {
  it('shows every page with an id the sidebar can scroll to', async () => {
    const groups = await setup(2)
    expect(groups).toHaveLength(2)
    expect(groups[0].id).toBe(`page-${state.doc!.pages[0].id}`)
  })

  it('gives layers the unrotated page size at the current zoom', async () => {
    await setup(1)
    expect(screen.getByText('layer 0: 600x800')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /zoom in/i }))
    expect(screen.getByText('layer 0: 750x1000')).toBeInTheDocument()
    expect(screen.getByText('125%')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /zoom out/i }))
    await userEvent.click(screen.getByRole('button', { name: /zoom out/i }))
    expect(screen.getByText('75%')).toBeInTheDocument()
  })

  it('makes room for a turned page', async () => {
    const [g] = await setup(1)
    expect(g).toHaveStyle({ width: '600px', height: '800px' })
    act(() => dispatch({ type: 'rotatePage', pageId: state.doc!.pages[0].id }))
    expect(g).toHaveStyle({ width: '800px', height: '600px' })
    expect(screen.getByText('layer 0: 600x800')).toBeInTheDocument()
  })

  it('fits the page to the width of the stage, but never wider than 712 px', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1232)
    await setup(1)
    expect(await screen.findByText('119%')).toBeInTheDocument()
    spy.mockRestore()
  })

  it('refits when the stage changes size', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1232)
    await setup(1)
    await screen.findByText('119%')
    spy.mockReturnValue(300)
    act(() => ro.resize())
    expect(screen.getByText('50%')).toBeInTheDocument()
    spy.mockRestore()
  })

  it('keeps a size she picked by hand when the stage resizes, until "Fit width"', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1232)
    await setup(1)
    await screen.findByText('119%')
    await userEvent.click(screen.getByRole('button', { name: /zoom in/i }))
    expect(screen.getByText('125%')).toBeInTheDocument()
    spy.mockReturnValue(300)
    act(() => ro.resize())
    expect(screen.getByText('125%')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /fit width/i }))
    expect(screen.getByText('50%')).toBeInTheDocument()
    spy.mockReturnValue(1232)
    act(() => ro.resize())
    expect(screen.getByText('119%')).toBeInTheDocument()
    spy.mockRestore()
  })
})

describe('PageList drawing', () => {
  it('draws only pages near the screen', async () => {
    const groups = await setup(3)
    expect(renderPage).not.toHaveBeenCalled()
    act(() => io.show(groups[1]))
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    const [, source, canvas, width] = renderPage.mock.calls[0]
    expect(source).toBe(1)
    expect(canvas).toBeInstanceOf(HTMLCanvasElement)
    expect(width).toBe(600)
  })

  it('draws again at the new zoom', async () => {
    const [g] = await setup(1)
    act(() => io.show(g))
    await waitFor(() => expect(renderPage).toHaveBeenCalledTimes(1))
    await userEvent.click(screen.getByRole('button', { name: /zoom in/i }))
    await waitFor(() => expect(renderPage).toHaveBeenLastCalledWith(expect.anything(), 0, expect.anything(), 750, expect.anything()))
  })

  it('says so when a page cannot be drawn', async () => {
    renderPage.mockRejectedValue(new Error('boom'))
    const [g] = await setup(1)
    act(() => io.show(g))
    expect(await within(g).findByText(/couldn’t show this page/i)).toBeInTheDocument()
  })
})

describe('PageList scrolling', () => {
  it('watches pages against the desk it is given, so nearby pages draw early', async () => {
    await setup(2)
    const desk = screen.getByRole('main')
    expect(io.roots.length).toBeGreaterThan(0)
    expect(io.roots.every(r => r === desk)).toBe(true)
  })
})

describe('PageList when things go wrong', () => {
  it('does not crash while a second, longer file is still loading', async () => {
    await setup(1)
    let finish: (p: unknown) => void = () => {}
    loadPdf.mockImplementation(() => ({ promise: new Promise(r => { finish = r }), destroy: vi.fn() }))
    act(() => dispatch({ type: 'open', name: 'b.pdf', bytes: new Uint8Array([37, 80, 68, 70, 1]), pageCount: 3 }))
    expect(screen.getByRole('status')).toHaveTextContent(/opening/i)
    await act(async () => finish(fakePdf(3)))
    expect(await screen.findAllByRole('group', { name: /^Page \d+$/ })).toHaveLength(3)
  })

  it('still shows the other pages when one page cannot be read', async () => {
    const pdf = fakePdf(2)
    const good = pdf.getPage.getMockImplementation()!
    pdf.getPage.mockImplementation(async (n?: number) => {
      if (n === 2) throw new Error('bad page')
      return good()
    })
    loadPdf.mockImplementation(() => ({ promise: Promise.resolve(pdf), destroy: vi.fn() }))
    render(
      <DocProvider>
        <Opener pages={2} onState={(s, d) => { state = s; dispatch = d }} />
        <Desk renderLayers={() => null} />
      </DocProvider>,
    )
    expect(await screen.findAllByRole('group', { name: /^Page \d+$/ })).toHaveLength(2)
  })
})

describe('the zoom pill over the paper', () => {
  it('recedes once the desk scrolls (it then sits over the paper), and comes back at the top', async () => {
    await setup()
    const pill = screen.getByRole('toolbar', { name: 'Page size' })
    expect(pill).not.toHaveAttribute('data-recede')
    const desk = document.querySelector('main')!
    act(() => { desk.scrollTop = 300; desk.dispatchEvent(new Event('scroll')) })
    expect(pill).toHaveAttribute('data-recede')
    act(() => { desk.scrollTop = 0; desk.dispatchEvent(new Event('scroll')) })
    expect(pill).not.toHaveAttribute('data-recede')
  })

  it('checks again after a zoom, which moves the paper without a scroll', async () => {
    await setup()
    const pill = screen.getByRole('toolbar', { name: 'Page size' })
    const desk = document.querySelector('main')!
    act(() => { desk.scrollTop = 300; desk.dispatchEvent(new Event('scroll')) })
    expect(pill).toHaveAttribute('data-recede')
    desk.scrollTop = 0
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
    await waitFor(() => expect(pill).not.toHaveAttribute('data-recede'))
  })
})
