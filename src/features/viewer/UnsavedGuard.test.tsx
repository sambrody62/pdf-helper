import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({ loadPdf: (b: Uint8Array) => loadPdf(b), renderPage: vi.fn() }))

import { DocProvider, useDoc } from '../../shared/DocContext'
import { useSaveRequest } from '../../shared/saveRequest'
import { DATE_DRAG_TYPE } from '../../shared/dateTool'
import { OpenScreen, OpenFileButton, CloseFileButton, FileHost } from './index'
import { UnsavedQuestion } from './UnsavedQuestion'
import { escapeFromBody, renderWithEscape, ToolLayer } from '../../shared/escape/testUtils'

const saveAsked = vi.fn()

function Probe() {
  const { state, dispatch } = useDoc()
  useSaveRequest(saveAsked)
  return (
    <>
      <p>{state.doc ? `open: ${state.doc.name}` : 'nothing open'}</p>
      <button type="button" onClick={() => dispatch({ type: 'setField', name: 'Name', value: 'Jane' })}>change</button>
    </>
  )
}

function Starter() {
  const { state, dispatch } = useDoc()
  const [shown, setShown] = useState(true)
  if (!state.doc) {
    return <button type="button" onClick={() => dispatch({ type: 'open', name: 'w9.pdf', bytes: new Uint8Array([1]), pageCount: 1 })}>start</button>
  }
  return (
    <FileHost>
      {shown && <><OpenFileButton /><CloseFileButton /></>}
      <button type="button" onClick={() => setShown(false)}>hide buttons</button>
    </FileHost>
  )
}

const pdfFile = (name = 'next.pdf') => new File(['%PDF-1.7\n'], name, { type: 'application/pdf' })

async function setup({ changed }: { changed: boolean }) {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><Starter /><Probe /></DocProvider>)
  await user.click(screen.getByRole('button', { name: 'start' }))
  if (changed) await user.click(screen.getByRole('button', { name: 'change' }))
  return user
}

beforeEach(() => {
  saveAsked.mockReset()
  loadPdf.mockReset()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('opening another PDF over her work', () => {
  it('opens straight away when nothing has changed', async () => {
    await setup({ changed: false })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByText('open: next.pdf')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks first when there are changes, and "Keep working" keeps them', async () => {
    const user = await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    const q = await screen.findByRole('dialog', { name: 'Open a new PDF?' })
    expect(q).toHaveTextContent('Your changes to w9.pdf will be lost unless you save first.')
    expect(screen.getByRole('button', { name: 'Keep working' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })

  it('"Open anyway" opens the new file', async () => {
    const user = await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    await user.click(await screen.findByRole('button', { name: 'Open anyway' }))
    expect(await screen.findByText('open: next.pdf')).toBeInTheDocument()
  })

  it('"Save first" opens Save and keeps her work', async () => {
    const user = await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    await user.click(await screen.findByRole('button', { name: 'Save first' }))
    expect(saveAsked).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })

  it('Esc means "Keep working" and goes no further', async () => {
    const user = await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    await screen.findByRole('dialog')
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onWindowKey).not.toHaveBeenCalled()
  })

  it('a file that is not a PDF shows the message without asking', async () => {
    await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), new File(['hi'], 'notes.txt'), { applyAccept: false })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('the unsaved question and Escape', () => {
  it('is the top Escape layer: Esc means "Keep working" even with focus on the page, and a picked tool stays', () => {
    const onKeep = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><UnsavedQuestion leaving="close" name="w9.pdf" onSave={vi.fn()} onGo={vi.fn()} onKeep={onKeep} /></>)
    escapeFromBody()
    expect(onKeep).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })
})

describe('dropping a PDF on the open workspace', () => {
  it('stops Chrome from leaving the app, and opens the dropped file', async () => {
    await setup({ changed: false })
    expect(fireEvent.dragOver(document.body, { dataTransfer: { types: ['Files'], files: [] } })).toBe(false)
    expect(fireEvent.drop(document.body, { dataTransfer: { types: ['Files'], files: [pdfFile('dropped.pdf')] } })).toBe(false)
    expect(await screen.findByText('open: dropped.pdf')).toBeInTheDocument()
  })

  it('asks first when there are changes', async () => {
    await setup({ changed: true })
    fireEvent.drop(document.body, { dataTransfer: { types: ['Files'], files: [pdfFile('dropped.pdf')] } })
    expect(await screen.findByRole('dialog', { name: 'Open a new PDF?' })).toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })

  it('leaves the Date button alone when it is dropped off the page', async () => {
    await setup({ changed: true })
    const date = { types: [DATE_DRAG_TYPE], files: [] }
    expect(fireEvent.dragOver(document.body, { dataTransfer: date })).toBe(true)
    expect(fireEvent.drop(document.body, { dataTransfer: date })).toBe(true)
    await act(async () => {})
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })
})

describe('Close PDF', () => {
  it('goes back to the start when nothing has changed', async () => {
    const user = await setup({ changed: false })
    await user.click(screen.getByRole('button', { name: 'Close PDF' }))
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })

  it('asks first when there are changes', async () => {
    const user = await setup({ changed: true })
    await user.click(screen.getByRole('button', { name: 'Close PDF' }))
    const q = screen.getByRole('dialog', { name: 'Close this PDF?' })
    expect(q).toHaveTextContent('Your changes to w9.pdf will be lost unless you save first.')
    await user.click(screen.getByRole('button', { name: 'Close anyway' }))
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })
})

describe('the file host outlives its buttons', () => {
  it('keeps the close question on screen after the Close button is gone', async () => {
    const user = await setup({ changed: true })
    await user.click(screen.getByRole('button', { name: 'Close PDF' }))
    await user.click(screen.getByRole('button', { name: 'hide buttons' }))
    expect(screen.queryByRole('button', { name: 'Close PDF' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close anyway' }))
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })

  it('opens a file picked after the Open button is gone', async () => {
    const user = await setup({ changed: false })
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('button', { name: 'hide buttons' }))
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByText('open: next.pdf')).toBeInTheDocument()
  })
})

describe('leaving the page', () => {
  const leave = () => {
    const e = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(e)
    return e.defaultPrevented
  }

  it('warns only while there are unsaved changes', async () => {
    const user = await setup({ changed: false })
    expect(leave()).toBe(false)
    await user.click(screen.getByRole('button', { name: 'change' }))
    expect(leave()).toBe(true)
  })
})

describe('"Open with PDF Helper" from the Files app', () => {
  it('opens the file Chrome hands over', async () => {
    let consumer: ((p: { files: { getFile: () => Promise<File> }[] }) => void) | undefined
    vi.stubGlobal('launchQueue', { setConsumer: (c: typeof consumer) => { consumer = c } })
    renderWithEscape(<DocProvider><OpenScreen /><Probe /></DocProvider>)
    await waitFor(() => expect(consumer).toBeDefined())
    await act(async () => consumer!({ files: [{ getFile: async () => pdfFile('from-files.pdf') }] }))
    expect(await screen.findByText('open: from-files.pdf')).toBeInTheDocument()
  })
})
