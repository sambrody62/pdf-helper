import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { FormFieldLayer } from './FormFieldLayer'
import type { FieldValues, FormField } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
const form = vi.hoisted(() => ({ fields: null as FormField[] | null, values: {} as FieldValues }))
vi.mock('../../shared/useFormFields', () => ({
  useFormFields: () => form.fields,
  useFormValues: () => form.values,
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
    expect(notes).toHaveClass('fill-later')
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveClass('fill-later')
    expect(screen.getByRole('textbox', { name: 'first name' })).not.toHaveClass('fill-later')
    await userEvent.type(notes, 'x')
    expect(notes).not.toHaveClass('fill-later')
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
