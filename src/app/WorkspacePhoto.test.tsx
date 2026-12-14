import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))
vi.mock('../features/photo/photoGlue', () => ({ fileToPhoto: vi.fn(), videoToPhoto: vi.fn(), straighten: vi.fn() }))

import { resetFactDb } from '../shared/factDb.memory.testutil'
import { fileToPhoto, straighten } from '../features/photo/photoGlue'
import { tinyJpeg } from '../features/photo/jpeg.testutil'
import { change, fakeFormPdf, live, openFromStart, pickFromMenu, renderWorkspace } from './testHarness'
import userEvent from '@testing-library/user-event'

const W = 400, H = 300
const photo = { img: { data: new Uint8ClampedArray(W * H * 4).fill(80), width: W, height: H }, url: 'data:,' }

beforeEach(() => {
  localStorage.clear()
  resetFactDb()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
  vi.mocked(fileToPhoto).mockResolvedValue(photo)
  vi.mocked(straighten).mockResolvedValue({ jpeg: tinyJpeg(), aspect: 8.5 / 11, lines: [{ x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }] })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const jpg = () => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'form.jpg', { type: 'image/jpeg' })

describe('a photo over an open PDF', () => {
  it('asks about her changes when "Use this" would replace the PDF, even if she made them after the photo steps opened', async () => {
    const user = await openFromStart()
    await user.upload(screen.getByLabelText(/choose a pdf/i), jpg())
    const panel = await screen.findByRole('complementary', { name: 'Picture of a paper' })
    change()
    await user.click(within(panel).getByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('Open a new PDF?')).toBeInTheDocument()
    expect(live.state!.doc!.name).toBe('w9.pdf')
    await user.click(screen.getByRole('button', { name: 'Open anyway' }))
    await screen.findByText('form (photo).pdf')
    expect(live.state!.doc!.name).toBe('form (photo).pdf')
  })

  it('"Take a picture of a paper form" with unsaved changes asks in picture words', async () => {
    const user = await openFromStart()
    change()
    await pickFromMenu(user, 'Take a picture of a paper form')
    expect(await screen.findByText('Take a new picture?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go on anyway' })).toBeInTheDocument()
  })

  it('once the photo opens, asks whether the AI may read the picture', async () => {
    const user = await openFromStart()
    await user.upload(screen.getByLabelText(/choose a pdf/i), jpg())
    const panel = await screen.findByRole('complementary', { name: 'Picture of a paper' })
    await user.click(within(panel).getByRole('button', { name: 'Use this' }))
    const ask = await screen.findByRole('complementary', { name: 'Read the picture' })
    expect(within(ask).getByText(/the AI needs to read the picture/)).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: 'Not now' }))
    expect(screen.queryByRole('complementary', { name: 'Read the picture' })).not.toBeInTheDocument()
  })

  it('does not ask again after she said Not now', async () => {
    localStorage.setItem('pdf-helper.read-pictures', 'no')
    const user = await openFromStart()
    await user.upload(screen.getByLabelText(/choose a pdf/i), jpg())
    const panel = await screen.findByRole('complementary', { name: 'Picture of a paper' })
    await user.click(within(panel).getByRole('button', { name: 'Use this' }))
    await screen.findByText('form (photo).pdf')
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByRole('complementary', { name: 'Read the picture' })).not.toBeInTheDocument()
  })

  it('for a first-time user, offers to read the picture after Welcome is skipped', async () => {
    const user = userEvent.setup()
    renderWorkspace({ welcomed: false })
    await user.upload(screen.getByLabelText(/choose a pdf/i), jpg())
    const panel = await screen.findByRole('complementary', { name: 'Picture of a paper' })
    await user.click(within(panel).getByRole('button', { name: 'Use this' }))
    const welcome = await screen.findByRole('complementary', { name: 'Welcome' })
    await user.click(within(welcome).getByRole('button', { name: 'Skip' }))
    expect(await screen.findByRole('complementary', { name: 'Read the picture' })).toBeInTheDocument()
  })
})
