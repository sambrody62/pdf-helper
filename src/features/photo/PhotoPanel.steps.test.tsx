import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import { tinyJpeg } from './jpeg.testutil'
import type { Quad } from './homography'

vi.mock('./photoGlue', () => ({ fileToPhoto: vi.fn(), videoToPhoto: vi.fn(), straighten: vi.fn() }))
vi.mock('../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: vi.fn() }) }))
const guess = vi.hoisted(() => ({ quad: null as Quad | null }))
vi.mock('./straighten', async orig => {
  const real = await orig<typeof import('./straighten')>()
  return { ...real, guessCorners: (img: Parameters<typeof real.guessCorners>[0]) => guess.quad ?? real.guessCorners(img) }
})

import { straighten, videoToPhoto } from './photoGlue'
import { aLine, fakeCamera, photo, setup } from './photoPanel.testutil'

const page = (lines = [aLine]) => ({ jpeg: tinyJpeg(), aspect: 8.5 / 11, lines })

beforeEach(() => {
  fakeCamera()
  guess.quad = null
  vi.mocked(videoToPhoto).mockReturnValue(photo)
  vi.mocked(straighten).mockReset().mockImplementation(async () => page())
})
afterEach(() => {
  cleanup()
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

async function toCorners() {
  const user = await setup()
  await user.click(await screen.findByRole('button', { name: 'Take picture' }))
  return user
}

describe('PhotoPanel: opening over her work', () => {
  it('asks about unsaved changes at the moment she presses "Use this", and opens only if she goes on', async () => {
    let waiting: (() => void) | null = null
    const user = await setup({ askFirst: go => { waiting = go } })
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    await waitFor(() => expect(waiting).not.toBeNull())
    expect(screen.getByText('nothing open')).toBeInTheDocument()
    waiting!()
    expect(await screen.findByText('open: Paper form (photo).pdf (1)')).toBeInTheDocument()
  })

  it('opens nothing when she leaves (Escape, or another panel) while the page is being straightened', async () => {
    let finish: (p: ReturnType<typeof page>) => void = () => {}
    vi.mocked(straighten).mockImplementation(() => new Promise(done => { finish = done }))
    const user = await toCorners()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    await screen.findByText('Straightening the page…', { selector: '[role="status"]' })
    await user.click(screen.getByRole('button', { name: 'other panel' }))
    finish(page())
    await new Promise(r => setTimeout(r, 120))
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })
})

describe('PhotoPanel: when something is off', () => {
  it('refuses corners that can\'t be a page, with a plain message', async () => {
    guess.quad = [{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 12, y: 12 }, { x: 10, y: 12 }]
    const user = await toCorners()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(screen.getByRole('alert')).toHaveTextContent("Those corners don't look like a page. Drag the dots to the paper's corners.")
    expect(straighten).not.toHaveBeenCalled()
  })

  it('straightens with the dots in order even when she dragged them past each other', async () => {
    guess.quad = [{ x: 0, y: 0 }, { x: 400, y: 300 }, { x: 400, y: 0 }, { x: 0, y: 300 }]
    const user = await toCorners()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    await waitFor(() => expect(straighten).toHaveBeenCalledWith(photo, [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]))
  })

  it('says so when the page can\'t be made, and lets her try again', async () => {
    vi.mocked(straighten).mockResolvedValueOnce({ jpeg: new Uint8Array([1, 2, 3]), aspect: 1, lines: [aLine] })
    const user = await toCorners()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong making the page. Try again.')
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('open: Paper form (photo).pdf (1)')).toBeInTheDocument()
  })

  it('says when no lines were found, and opens it anyway on a second "Use this"', async () => {
    vi.mocked(straighten).mockImplementation(async () => page([]))
    const user = await toCorners()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No lines found. Check the corners, or tap the paper to type.')
    expect(screen.getByText('nothing open')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('open: Paper form (photo).pdf (1)')).toBeInTheDocument()
    expect(straighten).toHaveBeenCalledTimes(1)
  })
})

describe('PhotoPanel: focus and what a screen reader hears', () => {
  it('moves focus to the first corner dot, and back to the instruction on Retake', async () => {
    const user = await toCorners()
    expect(screen.getByRole('button', { name: /top left corner/i })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Retake' }))
    expect(screen.getByText(/lay the paper flat/i)).toHaveFocus()
  })

  it('reads "Straightening the page…" from one status line that is always there', async () => {
    vi.mocked(straighten).mockImplementation(() => new Promise(() => {}))
    const user = await toCorners()
    const status = screen.getByRole('status')
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    await waitFor(() => expect(status).toHaveTextContent('Straightening the page…'))
  })
})
