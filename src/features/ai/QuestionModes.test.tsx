import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as service from '../../shared/aiService'
import * as facts from '../../shared/factStore'
import { todayText } from '../../shared/dateTool'
import { loadDetails } from '../../shared/myDetails'
import type { FormField } from '../../shared/types'
import { useFormFields, useSignLines } from '../../shared/useFormFields'
import * as describe_ from './describeFields'
import { reply, seen, setup } from './aiFill.testUtils'
import { plainLabel } from './boxQuestions'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 2 }), destroy: () => {} }),
}))
vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn(), research: vi.fn() }))
vi.mock('../../shared/factStore', async orig => ({ ...(await orig()), listFacts: vi.fn(), addFacts: vi.fn() }))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn() }))
vi.mock('../../shared/useFormFields', () => ({ useFormFields: vi.fn(), useSignLines: vi.fn(), useFormValues: () => ({}) }))

const at = (y: number) => ({ x: 0.1, y, w: 0.3, h: 0.02 })
const text = (name: string, label: string, y: number): FormField => ({ name, label, type: 'text', source: 0, box: at(y) })
const NAME = text('name', 'Full name', 0.1)
const SSN = text('ssn', 'Social Security number', 0.2)
const DATE = text('date', 'Date', 0.8)
const SIGN = { name: 'sign:p0:7', label: 'Signature of applicant', source: 0, box: at(0.79) }

const card = (name: string) => screen.findByRole('region', { name })

async function fillWith(fields: FormField[], lines = [SIGN]) {
  vi.mocked(useFormFields).mockReturnValue(fields)
  vi.mocked(useSignLines).mockReturnValue(lines)
  const user = userEvent.setup()
  setup()
  await user.click(await screen.findByRole('button', { name: 'Fill' }))
  return user
}

describe('questions from the paper’s boxes', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'name', type: 'text', page: 1, label: 'Full name' }])
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('Save for a private number works only at 9 digits, keeps it in You, and sends nothing anywhere', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const user = await fillWith([NAME, SSN], [])
    const ask = await card('What is your Social Security number?')
    const save = within(ask).getByRole('button', { name: 'Save' })
    const entry = within(ask).getByLabelText('What is your Social Security number?')
    expect(entry).toHaveAttribute('type', 'text')
    expect(entry).toHaveAttribute('data-masked')
    expect(entry.closest('form')).toBeNull()
    expect(within(ask).getByText(/It goes on this form and in the PDF you save\. It is also kept in You, only on this device\./)).toBeInTheDocument()
    await user.type(entry, '12345678')
    expect(save).toBeDisabled()
    await user.type(entry, '9')
    expect(save).toBeEnabled()
    expect(within(ask).getByRole('checkbox', { name: 'Keep it in You for next time' })).toBeChecked()
    await user.click(save)
    await waitFor(() => expect(seen.fields.ssn).toBe('123-45-6789'))
    expect(seen.doc?.status.ssn).toEqual({ kind: 'filled', source: { kind: 'details', private: true } })
    expect(loadDetails().ssn).toBe('123-45-6789')
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(JSON.stringify(vi.mocked(service.fillForm).mock.calls)).not.toContain('6789')
  })

  it('with "Keep it" unticked, fills the box and keeps nothing', async () => {
    const user = await fillWith([NAME, SSN], [])
    const ask = await card('What is your Social Security number?')
    await user.click(within(ask).getByRole('checkbox', { name: 'Keep it in You for next time' }))
    expect(within(ask).getByText(/It goes on this form and in the PDF you save\. It is not kept in You\./)).toBeInTheDocument()
    await user.type(within(ask).getByLabelText('What is your Social Security number?'), '123-45-6789')
    await user.click(within(ask).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(seen.fields.ssn).toBe('123-45-6789'))
    expect(seen.doc?.status.ssn).toEqual({ kind: 'typed' })
    expect(loadDetails().ssn).toBe('')
  })

  it('Use today fills the date box', async () => {
    const user = await fillWith([NAME, DATE], [])
    const ask = await card('What date goes here?')
    expect(within(ask).queryByRole('button', { name: "I don't know" })).not.toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: `Use today · ${todayText(new Date())}` }))
    await waitFor(() => expect(seen.fields.date).toBe(todayText(new Date())))
  })

  it('Type a date writes what she typed', async () => {
    const user = await fillWith([NAME, DATE], [])
    const ask = await card('What date goes here?')
    await user.click(within(ask).getByRole('button', { name: 'Type a date' }))
    await user.type(within(ask).getByRole('textbox', { name: 'Date' }), '01/02/2026')
    await user.click(within(ask).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(seen.fields.date).toBe('01/02/2026'))
  })

  it('Sign opens the Sign panel pointed at the signature line; Do it later leaves it for later', async () => {
    const user = await fillWith([NAME, DATE])
    const ask = await card('Sign the form')
    await user.click(within(ask).getByRole('button', { name: 'Sign' }))
    expect(seen.panel).toEqual({ id: 'sign', targetBox: 'sign:p0:7' })
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    await user.click(within(await card('Sign the form')).getByRole('button', { name: 'Do it later' }))
    expect(seen.doc?.laterFields).toEqual(['sign:p0:7'])
    expect(await card('What date goes here?')).toBeInTheDocument()
  })

  it('on a form that takes an SSN or an EIN, asks which; a number in You fills in, else the card moves to its boxes', async () => {
    const W9 = [NAME, text('s1', 'Social security number (part 1)', 0.4), text('s2', 'Social security number (part 2)', 0.4),
      text('s3', 'Social security number (part 3)', 0.4), text('e1', 'Employer identification number (part 1)', 0.45),
      text('e2', 'Employer identification number (part 2)', 0.45)]
    const user = await fillWith(W9, [])
    const which = await card('Which number goes on this form?')
    await user.click(within(which).getByRole('button', { name: 'EIN (business tax ID)' }))
    const ask = await card('What is the business’s EIN?')
    expect(seen.questions?.active).toBe('e1')
    await user.type(within(ask).getByLabelText('What is the business’s EIN?'), '123456789')
    await user.click(within(ask).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect([seen.fields.e1, seen.fields.e2]).toEqual(['12', '3456789']))
    expect(loadDetails().ein).toBe('12-3456789')
  })
})

describe('the paper’s questions with That’s all for now and resending', () => {
  const nameQ = { id: 'q1', text: 'What is your full name?', fields: ['name'], help: '', researchable: false }
  const stopButton = (region: HTMLElement) => within(region).getByRole('button', { name: "That's all for now" })
  const noCard = () => waitFor(() => expect(screen.queryByRole('region')).not.toBeInTheDocument())

  beforeEach(() => {
    localStorage.clear()
    vi.mocked(describe_.readAiFields).mockResolvedValue([{ name: 'name', type: 'text', page: 1, label: 'Full name' }])
    vi.mocked(facts.listFacts).mockResolvedValue([])
    vi.mocked(facts.addFacts).mockReset().mockImplementation(async list => list.map((f, i) => ({ ...f, id: `new${i}` })))
    vi.mocked(service.fillForm).mockReset().mockResolvedValue(reply())
  })

  it('That’s all for now on the number card keeps a typed number (in You when ticked) and asks nothing more', async () => {
    const user = await fillWith([NAME, SSN, DATE])
    const ask = await card('What is your Social Security number?')
    await user.type(within(ask).getByLabelText('What is your Social Security number?'), '123456789')
    await user.click(stopButton(ask))
    await waitFor(() => expect(seen.fields.ssn).toBe('123-45-6789'))
    expect(loadDetails().ssn).toBe('123-45-6789')
    await noCard()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
  })

  it('That’s all for now on the number card with Keep unticked fills the box and keeps nothing', async () => {
    const user = await fillWith([NAME, SSN], [])
    const ask = await card('What is your Social Security number?')
    await user.click(within(ask).getByRole('checkbox', { name: 'Keep it in You for next time' }))
    await user.type(within(ask).getByLabelText('What is your Social Security number?'), '123456789')
    await user.click(stopButton(ask))
    await waitFor(() => expect(seen.fields.ssn).toBe('123-45-6789'))
    expect(loadDetails().ssn).toBe('')
  })

  it('That’s all for now on the AI’s question ends the questions; the next Fill asks the paper’s again', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [nameQ] }))
    const user = await fillWith([NAME, DATE])
    await user.click(stopButton(await card(nameQ.text)))
    await noCard()
    expect(service.fillForm).toHaveBeenCalledTimes(1)
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    expect(await card('Sign the form')).toBeInTheDocument()
  })

  it('a reopened answer that failed to send goes again with Fill, even with a sign card waiting', async () => {
    vi.mocked(service.fillForm).mockResolvedValueOnce(reply({ questions: [nameQ] }))
      .mockRejectedValueOnce(new service.AiServiceError('busy')).mockResolvedValueOnce(reply())
    const user = await fillWith([NAME, DATE])
    await user.click(within(await card(nameQ.text)).getByRole('button', { name: "I'll find it later" }))
    await card('Sign the form')
    act(() => seen.questions!.open('name'))
    await user.type(within(await card(nameQ.text)).getByRole('textbox', { name: `Answer: ${nameQ.text}` }), 'Ann Lee')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The AI is busy. Wait a minute and try again.')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Fill' }))
    await waitFor(() => expect(service.fillForm).toHaveBeenCalledTimes(3))
    expect(vi.mocked(service.fillForm).mock.calls[2][0].answers).toEqual([{ question: nameQ.text, answer: 'Ann Lee' }])
  })
})

describe('plainLabel', () => {
  it('reads a printed caption as plain words', () => {
    expect(plainLabel('(SIGNATURE OF DECLARANT)')).toBe('Signature of declarant')
    expect(plainLabel('Signature of U.S. person')).toBe('Signature of U.S. person')
    expect(plainLabel('Employee’s Signature: Date: / / __ .')).toBe('Employee’s Signature')
    expect(plainLabel('…signature (This form is not valid unless you sign it.)')).toBe('Signature')
  })
})
