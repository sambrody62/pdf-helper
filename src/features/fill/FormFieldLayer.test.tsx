import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { FormFieldLayer } from './FormFieldLayer'
import type { DocAction } from '../../shared/docReducer'
import type { FieldValues, FormField } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
const form = vi.hoisted(() => ({ fields: null as FormField[] | null, values: {} as FieldValues }))
vi.mock('../../shared/useFormFields', () => ({
  useFormFields: () => form.fields,
  useFormValues: () => form.values,
  useSignLines: () => [],
}))

const box = { x: 0.1, y: 0.2, w: 0.4, h: 0.05 }
const tiny = { x: 0.1, y: 0.5, w: 0.01, h: 0.01 }
const FIELDS: FormField[] = [
  { name: 'topmostSubform[0].Page1[0].f1_01[0]', label: 'first name', type: 'text', source: 0, box },
  { name: 'Notes', label: 'Notes', type: 'text', source: 0, box, multiline: true },
  { name: 'c1_1[0]', label: 'Agree', type: 'checkbox', source: 0, box: tiny },
  { name: 'Color', label: 'Color', type: 'radio', source: 0, box, exportValue: '0', exportLabel: 'Red' },
  { name: 'Color', label: 'Color', type: 'radio', source: 0, box, exportValue: '1', exportLabel: 'Blue' },
  { name: 'State', label: 'State', type: 'choice', source: 0, box, options: [{ value: 'TX', label: 'Texas' }, { value: 'CA', label: 'California' }] },
  { name: 'married', label: 'Married', type: 'checkbox', source: 0, box, exportValue: 'Yes', exportLabel: 'Yes' },
  { name: 'married', label: 'Married', type: 'checkbox', source: 0, box, exportValue: 'No', exportLabel: 'No' },
  { name: 'Other page', label: 'Other page', type: 'text', source: 1, box },
]

function setup(fields = FIELDS, later: string[] = []) {
  form.fields = fields
  const state = makeState([{ type: 'markLater', names: later }], 2)
  const page = state.doc!.pages[0]
  return renderWithDoc(<FormFieldLayer page={page} size={{ width: 600, height: 800 }} />, state)
}

describe('FormFieldLayer', () => {
  beforeEach(() => { form.values = {} })

  it('shows nothing while the boxes are loading', () => {
    const { container } = setup(null as unknown as FormField[])
    expect(container.querySelectorAll('input, select, textarea')).toHaveLength(0)
  })

  it('puts a typing box over each text box on this page only', async () => {
    const { current } = setup()
    const first = screen.getByRole('textbox', { name: 'first name' })
    expect(first.style.left).toBe('60px')
    expect(first.style.top).toBe('160px')
    expect(first.style.width).toBe('240px')
    expect(first.style.height).toBe('40px')
    expect(screen.queryByRole('textbox', { name: 'Other page' })).toBeNull()
    await userEvent.type(first, 'Jane')
    expect(current().doc!.fields['topmostSubform[0].Page1[0].f1_01[0]']).toBe('Jane')
  })

  it('gently marks a box she will find later, until it has an answer', async () => {
    setup(FIELDS, ['Notes', 'State'])
    const notes = screen.getByRole('textbox', { name: 'Notes' })
    expect(notes).toHaveAttribute('data-state', 'later')
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveAttribute('data-state', 'later')
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveAttribute('data-state', 'empty')
    await userEvent.type(notes, 'x')
    expect(notes).toHaveAttribute('data-state', 'filled')
  })

  it('uses a many-line box for multi-line fields', async () => {
    const { current } = setup()
    const notes = screen.getByRole('textbox', { name: 'Notes' })
    expect(notes.tagName).toBe('TEXTAREA')
    await userEvent.type(notes, 'a{Enter}b')
    expect(current().doc!.fields.Notes).toBe('a\nb')
  })

  it('ticks and unticks checkboxes', async () => {
    const { current } = setup()
    const agree = screen.getByRole('checkbox', { name: 'Agree' })
    await userEvent.click(agree)
    expect(current().doc!.fields['c1_1[0]']).toBe(true)
    expect(agree).toBeChecked()
    await userEvent.click(agree)
    expect(current().doc!.fields['c1_1[0]']).toBe(false)
  })

  it('gives tiny checkboxes a finger-sized tap area around them', async () => {
    const { current } = setup()
    const agree = screen.getByRole('checkbox', { name: 'Agree' })
    const hit = agree.closest('label')!
    expect(parseFloat(hit.style.width)).toBeGreaterThanOrEqual(44)
    expect(parseFloat(hit.style.height)).toBeGreaterThanOrEqual(44)
    // Centred on the 6px × 8px box at (60, 400).
    expect(parseFloat(hit.style.left) + parseFloat(hit.style.width) / 2).toBeCloseTo(63)
    expect(parseFloat(hit.style.top) + parseFloat(hit.style.height) / 2).toBeCloseTo(404)
    await userEvent.click(hit)
    expect(current().doc!.fields['c1_1[0]']).toBe(true)
  })

  it('picks one radio button in a group, named by the words beside it', async () => {
    const { current } = setup()
    await userEvent.click(screen.getByRole('radio', { name: 'Color: Blue' }))
    expect(current().doc!.fields.Color).toBe('1')
    expect(screen.getByRole('radio', { name: 'Color: Blue' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Color: Red' })).not.toBeChecked()
  })

  it('ticks only the picked box in a checkbox group and saves its on-value', async () => {
    const { current } = setup()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Married: No' }))
    expect(current().doc!.fields.married).toBe('No')
    expect(screen.getByRole('checkbox', { name: 'Married: No' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Married: Yes' })).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Married: No' }))
    expect(current().doc!.fields.married).toBe('')
  })

  it('shows dropdown words and saves the matching value', async () => {
    const { current } = setup()
    const state = screen.getByRole('combobox', { name: 'State' })
    await userEvent.selectOptions(state, 'California')
    expect(current().doc!.fields.State).toBe('CA')
    expect(screen.getByRole('option', { name: 'California' })).toHaveProperty('selected', true)
  })

  it('shows answers already saved in the PDF until she changes them', async () => {
    form.values = { 'topmostSubform[0].Page1[0].f1_01[0]': 'Ann', 'c1_1[0]': true, Color: '0', State: 'TX', married: 'Yes' }
    setup()
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveValue('Ann')
    expect(screen.getByRole('checkbox', { name: 'Agree' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Color: Red' })).toBeChecked()
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveValue('TX')
    expect(screen.getByRole('checkbox', { name: 'Married: Yes' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Married: No' })).not.toBeChecked()
    // The page image already shows the PDF's own copy of the words, so the box covers it.
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveAttribute('data-covers')
    expect(screen.getByRole('textbox', { name: 'Notes' })).not.toHaveAttribute('data-covers')
  })

  it('marks each box with its form name so the AI questions can point at it', () => {
    setup()
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveAttribute('data-field', 'topmostSubform[0].Page1[0].f1_01[0]')
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAttribute('data-field', 'Notes')
    expect(screen.getByRole('checkbox', { name: 'Agree' })).toHaveAttribute('data-field', 'c1_1[0]')
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveAttribute('data-field', 'State')
  })

  it('scales the text with the page size', () => {
    setup()
    const size = parseFloat(screen.getByRole('textbox', { name: 'first name' }).style.fontSize)
    expect(size).toBeGreaterThan(10)
    expect(size).toBeLessThanOrEqual(40)
  })

  it('shows blank lines as typing boxes in reading order, and her words count as a change', async () => {
    const blanks: FormField[] = [
      { name: 'blank:p0:1@1000,1000,2000,200', label: 'Petitioner A', type: 'text', source: 0, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.02 } },
      { name: 'blank:p0:2@4000,1000,2000,200', label: 'Case No.', type: 'text', source: 0, box: { x: 0.4, y: 0.1, w: 0.2, h: 0.02 } },
    ]
    const { current } = setup(blanks)
    expect(screen.getAllByRole('textbox').map(t => t.getAttribute('aria-label'))).toEqual(['Petitioner A', 'Case No.'])
    await userEvent.click(screen.getByRole('textbox', { name: 'Petitioner A' }))
    await userEvent.tab()
    expect(screen.getByRole('textbox', { name: 'Case No.' })).toHaveFocus()
    await userEvent.keyboard('FA-123')
    expect(current().doc!.fields['blank:p0:2@4000,1000,2000,200']).toBe('FA-123')
    expect(current().dirty).toBe(true)
  })
})

describe('FormFieldLayer field status', () => {
  const NAME = 'topmostSubform[0].Page1[0].f1_01[0]'
  const PAPER = { kind: 'paper', title: 'Lease', page: 2 } as const
  beforeEach(() => { form.values = {} })

  function withActions(actions: DocAction[]) {
    form.fields = FIELDS
    const state = makeState(actions, 2)
    return renderWithDoc(<FormFieldLayer page={state.doc!.pages[0]} size={{ width: 600, height: 800 }} />, state)
  }

  it('shows a suggestion in the box, waiting for her check, with nothing saved yet', () => {
    const { current } = withActions([{ type: 'suggest', rows: [{ name: NAME, value: 'Jane', source: PAPER }] }])
    const box = screen.getByRole('textbox', { name: 'first name' })
    expect(box).toHaveAttribute('data-state', 'review')
    expect(box).toHaveValue('Jane')
    expect(screen.getByRole('button', { name: 'Check suggestion' })).toBeInTheDocument()
    expect(current().doc!.fields[NAME]).toBeUndefined()
  })

  it('typing over the suggestion and pressing Enter saves her words as typed', async () => {
    const { current } = withActions([{ type: 'suggest', rows: [{ name: NAME, value: 'Jane', source: PAPER }] }])
    const box = screen.getByRole('textbox', { name: 'first name' })
    await userEvent.tripleClick(box)
    await userEvent.keyboard('Joan')
    expect(current().doc!.fields[NAME]).toBeUndefined()
    await userEvent.keyboard('{Enter}')
    expect(current().doc!.fields[NAME]).toBe('Joan')
    expect(current().doc!.status[NAME]).toEqual({ kind: 'typed' })
  })

  it('typing the suggestion itself keeps its source', async () => {
    const { current } = withActions([{ type: 'suggest', rows: [{ name: NAME, value: 'Jane', source: PAPER }] }])
    const box = screen.getByRole('textbox', { name: 'first name' })
    await userEvent.clear(box)
    await userEvent.type(box, 'Jane{Enter}')
    expect(current().doc!.status[NAME]).toEqual({ kind: 'filled', source: PAPER })
  })

  it('leaving a suggestion box without changing it keeps it waiting', async () => {
    const { current } = withActions([{ type: 'suggest', rows: [{ name: NAME, value: 'Jane', source: PAPER }] }])
    await userEvent.click(screen.getByRole('textbox', { name: 'first name' }))
    await userEvent.tab()
    await userEvent.click(screen.getByRole('textbox', { name: 'Notes' }))
    expect(current().doc!.status[NAME]).toMatchObject({ kind: 'review' })
  })

  it('a ticked suggestion shows ticked until she decides', async () => {
    const { current } = withActions([{ type: 'suggest', rows: [{ name: 'c1_1[0]', value: true, source: PAPER }] }])
    const agree = screen.getByRole('checkbox', { name: 'Agree' })
    expect(agree).toBeChecked()
    expect(agree).toHaveAttribute('data-state', 'review')
    expect(current().doc!.fields['c1_1[0]']).toBeUndefined()
  })

  it('a private number from You shows "From You" with a lock', async () => {
    withActions([{ type: 'fillSure', rows: [{ name: NAME, value: 'Jane', source: { kind: 'details', private: true } }] }])
    await userEvent.click(screen.getByRole('textbox', { name: 'first name' }))
    const note = screen.getByText('From You')
    expect(note.querySelector('svg')).toHaveAttribute('data-icon', 'lock')
  })

  it('focusing a filled box shows where its answer came from', async () => {
    withActions([{ type: 'fillSure', rows: [{ name: NAME, value: 'Jane', source: { kind: 'details' } }] }])
    const box = screen.getByRole('textbox', { name: 'first name' })
    expect(box).toHaveAttribute('data-state', 'filled')
    expect(screen.queryByText('From your details')).toBeNull()
    await userEvent.click(box)
    expect(screen.getByText('From your details')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('textbox', { name: 'Notes' }))
    expect(screen.queryByText('From your details')).toBeNull()
  })

  it('marks the tag of the box she is in as active, so it alone stays while a panel covers the margin', async () => {
    withActions([{ type: 'suggest', rows: [{ name: NAME, value: 'Jane', source: PAPER }] }, { type: 'markLater', names: ['Notes'] }])
    const pill = screen.getByRole('button', { name: 'Check suggestion' })
    expect(pill).not.toHaveAttribute('data-active')
    await userEvent.click(screen.getByRole('textbox', { name: 'Notes' }))
    expect(screen.getByRole('button', { name: 'Later · Notes' })).toHaveAttribute('data-active')
    expect(pill).not.toHaveAttribute('data-active')
  })

  it('focusing a box she typed says so', async () => {
    withActions([])
    const box = screen.getByRole('textbox', { name: 'first name' })
    await userEvent.type(box, 'Ann')
    expect(screen.getByText('You typed this')).toBeInTheDocument()
  })

  it('an unticked checkbox counts as empty, a ticked one as filled', async () => {
    form.values = { 'c1_1[0]': false, married: 'Off' }
    withActions([])
    const agree = screen.getByRole('checkbox', { name: 'Agree' })
    expect(agree).toHaveAttribute('data-state', 'empty')
    expect(screen.getByRole('checkbox', { name: 'Married: Yes' })).toHaveAttribute('data-state', 'empty')
    await userEvent.click(agree)
    expect(agree).toHaveAttribute('data-state', 'filled')
  })

  it('a box left for later shows the dashed Later pill', () => {
    withActions([{ type: 'markLater', names: ['Notes'] }])
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveAttribute('data-state', 'later')
    expect(screen.getByRole('button', { name: 'Later · Notes' })).toHaveClass('fill-pill-later')
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveAttribute('data-state', 'empty')
  })
})
