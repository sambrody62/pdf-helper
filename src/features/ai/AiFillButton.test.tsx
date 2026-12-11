import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { AiFillButton } from './AiFillButton'
import * as client from './helperClient'
import * as describe_ from './describeFields'
import type { AiField } from './describeFields'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1 }), destroy: () => {} }),
}))
vi.mock('./helperClient', () => ({ isHelperUp: vi.fn(), askForFill: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))

const fields: AiField[] = [
  { name: 'name', type: 'text', page: 1, label: 'Full name' },
  { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
  { name: 'state', type: 'choice', page: 1, label: 'State', options: [{ value: 'nj', label: 'New Jersey' }, { value: 'ny', label: 'New York' }] },
]

let fieldsSeen: Record<string, unknown> = {}
function Harness() {
  const { state, dispatch } = useDoc()
  useEffect(() => { dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 }) }, [dispatch])
  fieldsSeen = state.doc?.fields ?? {}
  return state.doc ? <AiFillButton /> : null
}
const setup = () => render(<DocProvider><Harness /></DocProvider>)

describe('AiFillButton', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(client.isHelperUp).mockResolvedValue(true)
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
    vi.mocked(client.askForFill).mockResolvedValue({ name: 'Jane', agree: true, state: 'ny' })
  })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it('stays hidden while the helper is not running', async () => {
    vi.mocked(client.isHelperUp).mockResolvedValue(false)
    setup()
    await waitFor(() => expect(client.isHelperUp).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Fill with AI' })).not.toBeInTheDocument()
  })

  it('checks the helper again every 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(client.isHelperUp).mockResolvedValue(false)
    setup()
    await waitFor(() => expect(client.isHelperUp).toHaveBeenCalledTimes(1))
    vi.mocked(client.isHelperUp).mockResolvedValue(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(await screen.findByRole('button', { name: 'Fill with AI' })).toBeInTheDocument()
  })

  it('shows suggestions to tick and edit, then puts them in', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    const name = await screen.findByRole('textbox', { name: 'Answer for Full name' })
    expect(name).toHaveValue('Jane')
    await user.clear(name)
    await user.type(name, 'Jane B')
    await user.click(screen.getByRole('checkbox', { name: 'Use: State' }))
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(fieldsSeen).toEqual({ name: 'Jane B', agree: true })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows a choice by its words and puts in its saved value', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    const state = await screen.findByRole('combobox', { name: 'Answer for State' })
    expect(screen.getByRole('option', { name: 'New York' })).toHaveProperty('selected', true)
    await user.selectOptions(state, 'New Jersey')
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(fieldsSeen.state).toBe('nj')
  })

  it('says so when the PDF has no boxes', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([])
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText('This PDF has no boxes to fill. Use Type text instead.')).toBeInTheDocument()
    expect(client.askForFill).not.toHaveBeenCalled()
  })

  it('says so when every box is one the form works out itself', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'total', type: 'text', page: 1, readOnly: true }])
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText('This PDF has no boxes to fill. Use Type text instead.')).toBeInTheDocument()
    expect(client.askForFill).not.toHaveBeenCalled()
  })

  it('shows a plain message when the AI fails, and can try again', async () => {
    vi.mocked(client.askForFill).mockRejectedValueOnce(new Error("The AI couldn't fill this form right now."))
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText(/couldn't fill this form/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('textbox', { name: 'Answer for Full name' })).toBeInTheDocument()
  })

  it('never shows a technical error from reading the PDF', async () => {
    vi.mocked(describe_.readAiFields).mockRejectedValue(new Error('Invalid PDF structure: bad XRef entry'))
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText(/couldn't read the boxes on this PDF/)).toBeInTheDocument()
    expect(screen.queryByText(/XRef/)).not.toBeInTheDocument()
  })

  it('moves keyboard focus into the window while the AI works', async () => {
    vi.mocked(client.askForFill).mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await screen.findByText(/The AI is filling/)
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
  })

  it('says when the AI found nothing it could fill', async () => {
    vi.mocked(client.askForFill).mockResolvedValue({})
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText(/didn't find anything to fill/)).toBeInTheDocument()
  })

  it('closing the window while the AI works cancels the request', async () => {
    vi.mocked(client.askForFill).mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    await screen.findByText(/The AI is filling/)
    const calls = vi.mocked(client.askForFill).mock.calls
    const signal = calls[calls.length - 1]?.[3]
    expect(signal?.aborted).toBe(false)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
  })

  it('offers no Try again when the form is too big for the AI', async () => {
    const tooBig = Object.assign(new Error('This form is too big for the AI.'), { canRetry: false })
    vi.mocked(client.askForFill).mockRejectedValueOnce(tooBig)
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole('button', { name: 'Fill with AI' }))
    expect(await screen.findByText(/too big for the AI/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })
})
