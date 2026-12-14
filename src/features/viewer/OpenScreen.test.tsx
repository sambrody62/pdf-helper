import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({ loadPdf: (b: Uint8Array) => loadPdf(b), renderPage: vi.fn() }))

import { DocProvider, useDoc } from '../../shared/DocContext'
import { OpenScreen, FileHost } from './index'
import { OpenFileButton } from './fileButtons.testUtils'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { MESSAGES } from './openFile'

function Probe() {
  const { state } = useDoc()
  const { panel } = usePanels()
  return (
    <>
      <p>{state.doc ? `open: ${state.doc.name} (${state.doc.pages.length})` : 'nothing open'}</p>
      <p>{panel ? `panel: ${panel.id}${panel.id === 'photo' && panel.file ? ` ${panel.file.name}` : ''}` : 'no panel'}</p>
    </>
  )
}

const pdfFile = (name = 'lease.pdf') => new File(['%PDF-1.7\n'], name, { type: 'application/pdf' })
const jpgFile = (name = 'form.jpg') => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])], name, { type: 'image/jpeg' })

afterEach(cleanup)

beforeEach(() => {
  loadPdf.mockReset()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: vi.fn() }))
})

describe('OpenScreen', () => {
  const setup = () => render(<DocProvider><PanelProvider><OpenScreen /><Probe /></PanelProvider></DocProvider>)

  it('shows a big Open a PDF button', () => {
    setup()
    expect(screen.getByRole('button', { name: /open a pdf/i })).toBeInTheDocument()
  })

  it('opens a picked PDF', async () => {
    setup()
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByText('open: lease.pdf (3)')).toBeInTheDocument()
  })

  it('opens a dropped PDF', async () => {
    setup()
    const zone = screen.getByRole('region', { name: /open a pdf/i })
    fireEvent.dragOver(zone, { dataTransfer: { files: [pdfFile()], types: ['Files'] } })
    fireEvent.drop(zone, { dataTransfer: { files: [pdfFile('drop.pdf')] } })
    expect(await screen.findByText('open: drop.pdf (3)')).toBeInTheDocument()
  })

  it('offers to take a picture of a paper form', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Take a picture of a paper form' }))
    expect(screen.getByText('panel: photo')).toBeInTheDocument()
  })

  it('takes a picked or dropped picture to the photo steps', async () => {
    setup()
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), jpgFile())
    expect(await screen.findByText('panel: photo form.jpg')).toBeInTheDocument()
    const zone = screen.getByRole('region', { name: /open a pdf/i })
    fireEvent.drop(zone, { dataTransfer: { files: [jpgFile('drop.png')] } })
    expect(await screen.findByText('panel: photo drop.png')).toBeInTheDocument()
    expect(loadPdf).not.toHaveBeenCalled()
  })

  it('lets the file chooser pick pictures as well as PDFs', () => {
    setup()
    expect(screen.getByLabelText(/choose a pdf/i)).toHaveAttribute('accept', expect.stringContaining('image/jpeg'))
  })

  it('explains when the file is not a PDF', async () => {
    setup()
    const input = screen.getByLabelText(/choose a pdf/i)
    await userEvent.upload(input, new File(['hello'], 'notes.txt'), { applyAccept: false })
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.notPdf)
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })

  it('explains when the PDF has a password', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.reject({ name: 'PasswordException' }), destroy: vi.fn() }))
    setup()
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.password)
  })
})

describe('Open from the menu', () => {
  it('opens another PDF', async () => {
    render(<DocProvider><PanelProvider><FileHost><OpenFileButton /></FileHost><Probe /></PanelProvider></DocProvider>)
    expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile('other.pdf'))
    expect(await screen.findByText('open: other.pdf (3)')).toBeInTheDocument()
  })

  it('takes a picked picture to the photo steps', async () => {
    render(<DocProvider><PanelProvider><FileHost><OpenFileButton /></FileHost><Probe /></PanelProvider></DocProvider>)
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), jpgFile('lease.jpg'))
    expect(await screen.findByText('panel: photo lease.jpg')).toBeInTheDocument()
  })

  it('shows a plain message when the file is broken', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.reject(new Error('bad')), destroy: vi.fn() }))
    render(<DocProvider><PanelProvider><FileHost><OpenFileButton /></FileHost><Probe /></PanelProvider></DocProvider>)
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.broken)
  })
})
