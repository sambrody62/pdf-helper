import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { PanelProvider, usePanels } from '../shared/panels/PanelContext'
import type { PanelRequest } from '../shared/panels/types'

vi.mock('../shared/DocContext', () => ({ useDoc: () => ({ state: { doc: { photoRead: undefined, pages: [{ id: 'p0', source: 0, rotation: 0 }] } } }) }))
const pages = vi.hoisted(() => vi.fn())
vi.mock('../features/photo', () => ({ pagesToRead: pages }))

import { useReadOffer } from './useReadOffer'

const bytes = new Uint8Array([1])
const panels: { show: (p: PanelRequest) => void; close: () => void } = { show: () => {}, close: () => {} }

function Probe() {
  const { panel, show, close } = usePanels()
  panels.show = show
  panels.close = () => close()
  useReadOffer(bytes)
  return <p>{panel ? `panel: ${panel.id}` : 'no panel'}</p>
}

beforeEach(() => { localStorage.clear(); pages.mockReset().mockResolvedValue([{ source: 0 }]) })
afterEach(() => localStorage.clear())

describe('useReadOffer', () => {
  it('offers Read the picture again once Welcome, shown over it, closes', async () => {
    render(<PanelProvider><Probe /></PanelProvider>)
    await screen.findByText('panel: read')
    act(() => panels.show({ id: 'welcome' }))
    expect(screen.getByText('panel: welcome')).toBeInTheDocument()
    act(() => panels.close())
    expect(await screen.findByText('panel: read')).toBeInTheDocument()
  })

  it('waits while Welcome is open, then offers it', async () => {
    let done: (v: unknown) => void = () => {}
    pages.mockReturnValue(new Promise(r => { done = r }))
    render(<PanelProvider><Probe /></PanelProvider>)
    act(() => panels.show({ id: 'welcome' }))
    pages.mockResolvedValue([{ source: 0 }])
    await act(async () => done([{ source: 0 }]))
    expect(screen.getByText('panel: welcome')).toBeInTheDocument()
    act(() => panels.close())
    expect(await screen.findByText('panel: read')).toBeInTheDocument()
  })

  it('does not offer again once she closed the offer, or after Not now', async () => {
    render(<PanelProvider><Probe /></PanelProvider>)
    await screen.findByText('panel: read')
    act(() => panels.close())
    await new Promise(r => setTimeout(r, 20))
    expect(screen.getByText('no panel')).toBeInTheDocument()
    localStorage.setItem('pdf-helper.read-pictures', 'no')
    act(() => panels.show({ id: 'welcome' }))
    act(() => panels.close())
    await waitFor(() => expect(screen.getByText('no panel')).toBeInTheDocument())
  })
})
