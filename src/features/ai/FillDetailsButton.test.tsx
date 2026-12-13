import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import { FillDetailsButton } from './FillDetailsButton'
import * as describe_ from './describeFields'
import type { AiField } from './describeFields'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1 }), destroy: () => {} }),
}))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
const saved = vi.hoisted(() => ({ values: {} as Record<string, string | boolean> }))
vi.mock('../../shared/useFormFields', async orig => ({ ...(await orig()), useFormValues: () => saved.values }))

const KEY = 'pdf-helper.my-details'
const fields: AiField[] = [
  { name: 'nm', type: 'text', page: 1, label: 'Full name' },
  { name: 'ph', type: 'text', page: 2, label: 'Phone' },
  { name: 'boss', type: 'text', page: 2, label: 'Name', section: 'Employers Only' },
]

let fieldsSeen: Record<string, unknown> = {}
let statusSeen: Record<string, unknown> = {}
function Harness({ first }: { first: DocAction[] }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 })
    first.forEach(dispatch)
  }, [dispatch, first])
  fieldsSeen = state.doc?.fields ?? {}
  statusSeen = state.doc?.status ?? {}
  return state.doc ? <FillDetailsButton /> : null
}
const setup = (first: DocAction[] = []) => render(<DocProvider><Harness first={first} /></DocProvider>)
const open = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole('button', { name: 'Fill my details' }))

describe('FillDetailsButton', () => {
  beforeEach(() => {
    localStorage.clear()
    saved.values = {}
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', lastName: 'Doe', phone: '609-555-0142' }))
    vi.mocked(describe_.readAiFields).mockResolvedValue(fields)
  })
  afterEach(cleanup)

  it('lists her answers with the box and page, all ticked, then puts the kept ones in', async () => {
    const user = userEvent.setup()
    setup()
    await open(user)
    const name = await screen.findByRole('textbox', { name: 'Answer for Full name' })
    expect(name).toHaveValue('Jane Doe')
    expect(screen.getByRole('checkbox', { name: 'Use: Full name' })).toBeChecked()
    expect(screen.getByText('(page 2)')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Use: Name' })).not.toBeInTheDocument()
    await user.clear(name)
    await user.type(name, 'Jane Q. Doe')
    await user.click(screen.getByRole('checkbox', { name: 'Use: Phone' }))
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(fieldsSeen).toEqual({ nm: 'Jane Q. Doe' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('works by keyboard: Tab to a tick box, Space to untick, Tab on to "Put these in"', async () => {
    const user = userEvent.setup()
    setup()
    await open(user)
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    await user.tab()
    expect(screen.getByRole('checkbox', { name: 'Use: Full name' })).toHaveFocus()
    await user.keyboard(' ')
    for (let i = 0; i < 5 && document.activeElement !== screen.getByRole('button', { name: 'Put these in' }); i++) await user.tab()
    await user.keyboard('{Enter}')
    expect(fieldsSeen).toEqual({ ph: '(609) 555-0142' })
    expect(statusSeen.ph).toEqual({ kind: 'filled', source: { kind: 'details' } })
  })

  it('never writes over a box she typed herself, and leaves it out of the list', async () => {
    const user = userEvent.setup()
    setup([{ type: 'setField', name: 'ph', value: '555-0000' }])
    await open(user)
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    expect(screen.queryByRole('checkbox', { name: 'Use: Phone' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(fieldsSeen).toEqual({ nm: 'Jane Doe', ph: '555-0000' })
  })

  it('leaves an answer already saved in the PDF alone', async () => {
    saved.values = { ph: '555-1111' }
    const user = userEvent.setup()
    setup()
    await open(user)
    await screen.findByRole('textbox', { name: 'Answer for Full name' })
    expect(screen.queryByRole('checkbox', { name: 'Use: Phone' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Put these in' }))
    expect(fieldsSeen).toEqual({ nm: 'Jane Doe' })
    expect(statusSeen.ph).toBeUndefined()
  })

  it('says so when every box for her details already has an answer', async () => {
    saved.values = { nm: 'Jane Doe', ph: '555-1111' }
    const user = userEvent.setup()
    setup()
    await open(user)
    expect(await screen.findByText('Your details are already in this form.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Put these in' })).not.toBeInTheDocument()
  })

  it('says so when no box matches her details', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'x', type: 'text', page: 1, label: 'Favorite color' }])
    const user = userEvent.setup()
    setup()
    await open(user)
    expect(await screen.findByText("We didn't find boxes for your details on this form.")).toBeInTheDocument()
  })

  it('says when it left boxes empty because they could be someone else\'s', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([...fields, { name: 'p', type: 'text', page: 1, label: 'PETITIONER' }, { name: 'sig', type: 'text', page: 1, label: 'Print name' }])
    const user = userEvent.setup()
    setup()
    await open(user)
    expect(await screen.findByText(/could be for you or for someone else/)).toBeInTheDocument()
  })

  it('offers to open My details when none are saved, then fills after saving', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    setup()
    await open(user)
    expect(await screen.findByText("You haven't saved your details yet.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open My details' }))
    expect(screen.getByRole('dialog', { name: 'My details' })).toHaveTextContent('Your SSN, EIN and license number go under You → Private numbers in the ••• menu.')
    await user.type(screen.getByRole('textbox', { name: 'First name' }), 'Ann')
    await user.type(screen.getByRole('textbox', { name: 'Last name' }), 'Lee')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('textbox', { name: 'Answer for Full name' })).toHaveValue('Ann Lee')
  })

  it('tells her when the PDF has no boxes', async () => {
    vi.mocked(describe_.readAiFields).mockResolvedValue([])
    const user = userEvent.setup()
    setup()
    await open(user)
    expect(await screen.findByText('This PDF has no boxes to fill. Use Type text instead.')).toBeInTheDocument()
  })
})
