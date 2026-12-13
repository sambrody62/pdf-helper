import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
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
}))

const box = { x: 0.1, y: 0.2, w: 0.4, h: 0.05 }
const at = (y: number) => ({ ...box, y })
const FIELDS: FormField[] = [
  { name: 'first', label: 'first name', type: 'text', source: 0, box },
  { name: 'agree', label: 'Agree', type: 'checkbox', source: 0, box: at(0.3) },
  { name: 'Color', label: 'Color', type: 'radio', source: 0, box: at(0.35), exportValue: '0', exportLabel: 'Red' },
  { name: 'Color', label: 'Color', type: 'radio', source: 0, box: at(0.36), exportValue: '1', exportLabel: 'Blue' },
  { name: 'State', label: 'State', type: 'choice', source: 0, box: at(0.4), options: [{ value: 'TX', label: 'Texas' }, { value: 'CA', label: 'California' }] },
  { name: 'married', label: 'Married', type: 'checkbox', source: 0, box: at(0.45), exportValue: 'Yes', exportLabel: 'Yes' },
  { name: 'married', label: 'Married', type: 'checkbox', source: 0, box: at(0.46), exportValue: 'No', exportLabel: 'No' },
  { name: 'acct', label: '7 List account number(s) here (optional)', type: 'text', source: 0, box: at(0.5) },
  { name: 'ssn1', label: 'Social security number (part 1)', type: 'text', source: 0, box: at(0.6) },
  { name: 'ssn2', label: 'Social security number (part 2)', type: 'text', source: 0, box: at(0.6) },
]
const PAPER = { kind: 'paper', title: 'Lease', page: 2 } as const
const suggest = (name: string, value: string | boolean): DocAction => ({ type: 'suggest', rows: [{ name, value, source: PAPER }] })

function setup(actions: DocAction[]) {
  form.fields = FIELDS
  const state = makeState(actions, 1)
  return renderWithDoc(<FormFieldLayer page={state.doc!.pages[0]} size={{ width: 600, height: 800 }} />, state)
}

describe('FormFieldLayer suggestions in tick boxes and dropdowns', () => {
  beforeEach(() => { form.values = {} })

  it('clicking a ticked suggestion keeps it, ticked, with its source', async () => {
    const { current } = setup([suggest('agree', true)])
    const agree = screen.getByRole('checkbox', { name: 'Agree' })
    await userEvent.click(agree)
    expect(agree).toBeChecked()
    expect(current().doc!.fields.agree).toBe(true)
    expect(current().doc!.status.agree).toEqual({ kind: 'filled', source: PAPER })
  })

  it('clicking the suggested radio button keeps it; another one is hers', async () => {
    const { current } = setup([suggest('Color', '1')])
    await userEvent.click(screen.getByRole('radio', { name: 'Color: Blue' }))
    expect(current().doc!.fields.Color).toBe('1')
    expect(current().doc!.status.Color).toEqual({ kind: 'filled', source: PAPER })
  })

  it('picking a radio button that was not suggested saves it as hers', async () => {
    const { current } = setup([suggest('Color', '1')])
    await userEvent.click(screen.getByRole('radio', { name: 'Color: Red' }))
    expect(current().doc!.fields.Color).toBe('0')
    expect(current().doc!.status.Color).toEqual({ kind: 'typed' })
  })

  it('clicking the suggested box in a checkbox group keeps it', async () => {
    const { current } = setup([suggest('married', 'Yes')])
    await userEvent.click(screen.getByRole('checkbox', { name: 'Married: Yes' }))
    expect(current().doc!.fields.married).toBe('Yes')
    expect(current().doc!.status.married).toEqual({ kind: 'filled', source: PAPER })
  })

  it('a dropdown shows the suggestion; picking it keeps it, picking another is hers', async () => {
    const { current } = setup([suggest('State', 'CA'), suggest('first', 'x')])
    const state = screen.getByRole('combobox', { name: 'State' })
    expect((state as HTMLSelectElement).selectedOptions[0]).toHaveTextContent('California')
    await userEvent.selectOptions(state, 'CA')
    expect(current().doc!.status.State).toEqual({ kind: 'filled', source: PAPER })
    expect(current().doc!.fields.State).toBe('CA')
  })

  it('picking another dropdown choice than the suggestion saves it as hers', async () => {
    const { current } = setup([suggest('State', 'CA')])
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'State' }), 'TX')
    expect(current().doc!.fields.State).toBe('TX')
    expect(current().doc!.status.State).toEqual({ kind: 'typed' })
  })
})

describe('FormFieldLayer suggestion card by keyboard', () => {
  beforeEach(() => { form.values = {} })

  it('Enter on Use this keeps the suggestion and puts the cursor back in the box', async () => {
    const { current } = setup([suggest('first', 'Jane')])
    await userEvent.click(screen.getByRole('textbox', { name: 'first name' }))
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Use this' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(current().doc!.status.first).toEqual({ kind: 'filled', source: PAPER })
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'first name' })).toHaveFocus())
  })

  it('Escape in a suggestion box puts the suggestion back and keeps it waiting', async () => {
    const { current } = setup([suggest('first', 'Jane')])
    const box = screen.getByRole('textbox', { name: 'first name' })
    await userEvent.type(box, ' Q')
    await userEvent.keyboard('{Escape}')
    expect(box).toHaveValue('Jane')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Agree' }))
    expect(current().doc!.status.first).toMatchObject({ kind: 'review' })
  })

  it('Use this after she changed the words saves her words', async () => {
    const { current } = setup([suggest('first', 'Jane')])
    await userEvent.type(screen.getByRole('textbox', { name: 'first name' }), ' Q')
    await userEvent.click(screen.getByRole('button', { name: 'Use this' }))
    expect(current().doc!.fields.first).toBe('Jane Q')
    expect(current().doc!.status.first).toEqual({ kind: 'typed' })
  })

  it('Escape on the card closes it and puts the cursor back in the box', async () => {
    setup([suggest('first', 'Jane')])
    await userEvent.click(screen.getByRole('textbox', { name: 'first name' }))
    await userEvent.tab()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('textbox', { name: 'first name' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Use this' })).not.toBeInTheDocument()
  })
})

describe('FormFieldLayer tags for boxes in parts', () => {
  it('the Later pill says the box in plain words, once for a box in parts', () => {
    setup([{ type: 'markLater', names: ['acct', 'ssn1', 'ssn2'] }])
    expect(screen.getByRole('button', { name: 'Later · List account number(s) here' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Later · Social security number$/ })).toHaveLength(1)
  })

  it('a suggestion in a box in parts shows one Check suggestion pill', () => {
    setup([{ type: 'suggest', rows: [{ name: 'ssn1', value: '123', source: PAPER }, { name: 'ssn2', value: '45', source: PAPER }] }])
    expect(screen.getAllByRole('button', { name: 'Check suggestion' })).toHaveLength(1)
    expect(screen.getByRole('textbox', { name: 'Social security number (part 2)' })).toHaveAttribute('data-state', 'review')
  })
  it('on phones, a tag under its box moves down instead of covering the tag above', () => {
    form.fields = [
      { name: 'addr', label: 'Address', type: 'text', source: 0, box: { x: 0.1, y: 0.6, w: 0.4, h: 0.05 } },
      { name: 'city', label: 'City', type: 'text', source: 0, box: { x: 0.1, y: 0.62, w: 0.4, h: 0.05 } },
    ]
    const state = makeState([{ type: 'markLater', names: ['addr', 'city'] }], 1)
    renderWithDoc(<FormFieldLayer page={state.doc!.pages[0]} size={{ width: 600, height: 800 }} />, state)
    expect(screen.getByRole('button', { name: 'Later · Address' }).style.top).toBe('520px')
    expect(screen.getByRole('button', { name: 'Later · City' }).style.top).toBe('554px')
  })
})
