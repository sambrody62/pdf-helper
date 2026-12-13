import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'

const loadPdf = vi.fn()
vi.mock('../../shared/pdfjs', () => ({ loadPdf: (b: Uint8Array) => loadPdf(b), renderPage: vi.fn() }))

import { DocProvider, useDoc } from '../../shared/DocContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { DATE_DRAG_TYPE } from '../../shared/dateTool'
import { OpenScreen, OpenFileButton, CloseFileButton, FileHost, useFileActions } from './index'
import { renderWithEscape } from '../../shared/escape/testUtils'

function Probe() {
  const { state, dispatch } = useDoc()
  const { panel } = usePanels()
  return (
    <>
      <p>{state.doc ? `open: ${state.doc.name}` : 'nothing open'}</p>
      <p>{panel ? `panel: ${JSON.stringify(panel)}` : 'no panel'}</p>
      <button type="button" onClick={() => dispatch({ type: 'setField', name: 'Name', value: 'Jane' })}>change</button>
    </>
  )
}

/** Stands in for the Send panel's "Open anyway" / "Close anyway". */
function GoAnyway() {
  const { goAnyway } = useFileActions()
  return <button type="button" onClick={goAnyway}>go anyway</button>
}

const asked = (ask: 'open' | 'close') => `panel: ${JSON.stringify({ id: 'send', step: 'unsaved', ask })}`

function Starter() {
  const { state, dispatch } = useDoc()
  const [shown, setShown] = useState(true)
  if (!state.doc) {
    return <button type="button" onClick={() => dispatch({ type: 'open', name: 'w9.pdf', bytes: new Uint8Array([1]), pageCount: 1 })}>start</button>
  }
  return (
    <FileHost>
      <GoAnyway />
      {shown && <><OpenFileButton /><CloseFileButton /></>}
      <button type="button" onClick={() => setShown(false)}>hide buttons</button>
    </FileHost>
  )
}

const pdfFile = (name = 'next.pdf') => new File(['%PDF-1.7\n'], name, { type: 'application/pdf' })

async function setup({ changed }: { changed: boolean }) {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><PanelProvider><Starter /><Probe /></PanelProvider></DocProvider>)
  await user.click(screen.getByRole('button', { name: 'start' }))
  if (changed) await user.click(screen.getByRole('button', { name: 'change' }))
  return user
}

beforeEach(() => {
  loadPdf.mockReset()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('opening another PDF over her work', () => {
  it('opens straight away when nothing has changed', async () => {
    await setup({ changed: false })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByText('open: next.pdf')).toBeInTheDocument()
    expect(screen.getByText('no panel')).toBeInTheDocument()
  })

  it('asks in the Send panel when there are changes, and opens nothing yet', async () => {
    await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    expect(await screen.findByText(asked('open'))).toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })

  it('"Open anyway" opens the new file', async () => {
    const user = await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), pdfFile())
    await screen.findByText(asked('open'))
    await user.click(screen.getByRole('button', { name: 'go anyway' }))
    expect(await screen.findByText('open: next.pdf')).toBeInTheDocument()
  })

  it('a file that is not a PDF shows the message without asking', async () => {
    await setup({ changed: true })
    await userEvent.upload(screen.getByLabelText(/choose a pdf/i), new File(['hi'], 'notes.txt'), { applyAccept: false })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('no panel')).toBeInTheDocument()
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
    expect(await screen.findByText(asked('open'))).toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
  })

  it('leaves the Date button alone when it is dropped off the page', async () => {
    await setup({ changed: true })
    const date = { types: [DATE_DRAG_TYPE], files: [] }
    expect(fireEvent.dragOver(document.body, { dataTransfer: date })).toBe(true)
    expect(fireEvent.drop(document.body, { dataTransfer: date })).toBe(true)
    await act(async () => {})
    expect(screen.getByText('no panel')).toBeInTheDocument()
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
    expect(screen.getByText(asked('close'))).toBeInTheDocument()
    expect(screen.getByText('open: w9.pdf')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'go anyway' }))
    expect(screen.getByText('nothing open')).toBeInTheDocument()
  })
})

describe('the file host outlives its buttons', () => {
  it('keeps the close question on screen after the Close button is gone', async () => {
    const user = await setup({ changed: true })
    await user.click(screen.getByRole('button', { name: 'Close PDF' }))
    await user.click(screen.getByRole('button', { name: 'hide buttons' }))
    expect(screen.queryByRole('button', { name: 'Close PDF' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'go anyway' }))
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
    renderWithEscape(<DocProvider><PanelProvider><OpenScreen /><Probe /></PanelProvider></DocProvider>)
    await waitFor(() => expect(consumer).toBeDefined())
    await act(async () => consumer!({ files: [{ getFile: async () => pdfFile('from-files.pdf') }] }))
    expect(await screen.findByText('open: from-files.pdf')).toBeInTheDocument()
  })
})
