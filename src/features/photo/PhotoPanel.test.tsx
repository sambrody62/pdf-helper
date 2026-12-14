import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { tinyJpeg } from './jpeg.testutil'

vi.mock('./photoGlue', () => ({ fileToPhoto: vi.fn(), videoToPhoto: vi.fn(), straighten: vi.fn() }))
vi.mock('../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: vi.fn() }) }))

import { DocProvider, useDoc } from '../../shared/DocContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { PhotoPanel } from './PhotoPanel'
import { fileToPhoto, straighten, videoToPhoto } from './photoGlue'

const W = 400, H = 300
const photo = { img: { data: new Uint8ClampedArray(W * H * 4).fill(80), width: W, height: H }, url: 'data:image/jpeg;base64,PHOTO' }

function Probe() {
  const { state } = useDoc()
  const { panel, show } = usePanels()
  return (
    <>
      <p>{state.doc ? `open: ${state.doc.name} (${state.doc.pages.length})` : 'nothing open'}</p>
      <p>{panel ? `panel: ${panel.id}` : 'no panel'}</p>
      <button type="button" onClick={() => show({ id: 'photo' })}>start</button>
    </>
  )
}

function Host() {
  const { panel } = usePanels()
  return panel?.id === 'photo' ? <PhotoPanel file={panel.file} /> : null
}

function fakeCamera() {
  const stream = { getTracks: () => [{ stop: vi.fn() }] }
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn(async () => stream) }, configurable: true })
}

async function setup(file?: File) {
  const user = userEvent.setup()
  render(<DocProvider><PanelProvider><Probe /><Host /></PanelProvider></DocProvider>)
  if (!file) await user.click(screen.getByRole('button', { name: 'start' }))
  return user
}

const fetchSpy = vi.fn()
beforeEach(() => {
  fakeCamera()
  vi.stubGlobal('fetch', fetchSpy)
  vi.mocked(videoToPhoto).mockReturnValue(photo)
  vi.mocked(fileToPhoto).mockResolvedValue(photo)
  vi.mocked(straighten).mockImplementation(async () => ({ jpeg: tinyJpeg(), aspect: 8.5 / 11, lines: [] }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

describe('PhotoPanel from the camera', () => {
  it('asks her to fit the paper in the corners, then lets her fix the corners', async () => {
    const user = await setup()
    expect(screen.getByText(/lay the paper flat and fit it inside the corners/i)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    expect(screen.getByText(/drag the dots to the corners of the paper/i)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /your picture of the paper/i })).toHaveAttribute('src', photo.url)
    expect(screen.getAllByRole('button', { name: /corner/i })).toHaveLength(4)
  })

  it('opens the straightened page as the PDF on "Use this", with nothing sent anywhere', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('open: Paper form (photo).pdf (1)')).toBeInTheDocument()
    expect(screen.getByText('no panel')).toBeInTheDocument()
    expect(straighten).toHaveBeenCalledWith(photo, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }])
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('"Add another page" keeps this page and takes the next one', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Add another page' }))
    expect(await screen.findByText(/page 2/i)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('open: Paper form (photo).pdf (2)')).toBeInTheDocument()
  })

  it('"Retake" goes back to the camera', async () => {
    const user = await setup()
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Retake' }))
    expect(await screen.findByRole('button', { name: 'Take picture' })).toBeInTheDocument()
  })

  it('says how to go on when there is no camera', async () => {
    Reflect.deleteProperty(navigator, 'mediaDevices')
    await setup()
    expect(await screen.findByRole('alert')).toHaveTextContent(/can't find a camera.*picture of the paper/i)
    expect(screen.getByRole('button', { name: 'Choose a picture' })).toBeInTheDocument()
  })
})

describe('PhotoPanel with a picked picture', () => {
  const file = new File(['x'], 'lease.jpg', { type: 'image/jpeg' })
  const renderWith = () => {
    const user = userEvent.setup()
    function Start() {
      const { show } = usePanels()
      return <button type="button" onClick={() => show({ id: 'photo', file })}>start</button>
    }
    render(<DocProvider><PanelProvider><Probe /><Start /><Host /></PanelProvider></DocProvider>)
    return user
  }

  it('goes straight to the corners and names the PDF after the picture', async () => {
    const user = renderWith()
    await user.click(screen.getAllByRole('button', { name: 'start' })[1])
    await user.click(await screen.findByRole('button', { name: 'Use this' }))
    expect(await screen.findByText('open: lease (photo).pdf (1)')).toBeInTheDocument()
    expect(fileToPhoto).toHaveBeenCalledWith(file)
  })

  it('explains when the picture cannot be read', async () => {
    vi.mocked(fileToPhoto).mockResolvedValue(null)
    const user = renderWith()
    await user.click(screen.getAllByRole('button', { name: 'start' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent(/can't open this picture/i)
    expect(screen.getByRole('button', { name: 'Take picture' })).toBeInTheDocument()
  })
})
