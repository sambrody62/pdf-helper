import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({ loadPdf: (b: Uint8Array) => loadPdf(b), renderPage: vi.fn() }))

import { DocProvider, useDoc } from '../../shared/DocContext'
import { OpenScreen, FileHost } from './index'
import { OpenFileButton } from './fileButtons.testUtils'
import { PanelProvider } from '../../shared/panels/PanelContext'
import { MESSAGES } from './openFile'

function Probe() {
  const { state } = useDoc()
  return <p>{state.doc ? `open: ${state.doc.name} (${state.doc.pages.length})` : 'nothing open'}</p>
}

const pdfFile = (name = 'lease.pdf') => new File(['%PDF-1.7\n'], name, { type: 'application/pdf' })

afterEach(cleanup)

beforeEach(() => {
  loadPdf.mockReset()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: vi.fn() }))
})

describe('OpenScreen', () => {
  const setup = () => render(<DocProvider><OpenScreen /><Probe /></DocProvider>)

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

  it('shows a plain message when the file is broken', async () => {
    loadPdf.mockImplementation(() => ({ promise: Promise.reject(new Error('bad')), destroy: vi.fn() }))
    render(<DocProvider><PanelProvider><FileHost><OpenFileButton /></FileHost><Probe /></PanelProvider></DocProvider>)
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.broken)
  })
})
