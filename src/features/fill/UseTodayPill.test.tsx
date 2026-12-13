import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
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
  useSignLines: () => [],
}))

const DATE: FormField = { name: 'f_date', label: 'Date', type: 'text', source: 0, box: { x: 0.1, y: 0.8, w: 0.2, h: 0.02 } }
const RIGHT: FormField = { name: 'f_signed', label: 'Date signed', type: 'text', source: 0, box: { x: 0.6, y: 0.9, w: 0.3, h: 0.02 } }
const OTHER: FormField[] = [
  { name: 'f_hire', label: '7. Date of rehire', type: 'text', source: 0, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.02 } },
  { name: 'f_name', label: 'Name', type: 'text', source: 0, box: { x: 0.1, y: 0.2, w: 0.2, h: 0.02 } },
]

function setup(fields: FormField[], values: FieldValues = {}) {
  form.fields = fields
  const state = makeState(Object.entries(values).map(([name, value]) => ({ type: 'setField', name, value })))
  const page = state.doc!.pages[0]
  return renderWithDoc(<FormFieldLayer page={page} size={{ width: 600, height: 800 }} />, state)
}

const pills = () => screen.queryAllByRole('button', { name: /^Use today/ })

beforeEach(() => {
  form.values = {}
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 9))
})
afterEach(() => { vi.useRealTimers() })

describe('Use today', () => {
  it('shows under an empty date box, reading the date, and not under other boxes', () => {
    setup([DATE, ...OTHER])
    const [pill] = pills()
    expect(pills()).toHaveLength(1)
    expect(pill).toHaveAccessibleName('Use today, 12/12/2026')
    expect(pill).toHaveTextContent('Use today · 12/12/2026')
    expect(pill).toHaveStyle({ left: '60px', top: '656px' })
  })

  it('does not show once the date box has an answer, typed now or saved in the PDF', () => {
    setup([DATE], { f_date: '01/02/2026' })
    expect(pills()).toHaveLength(0)
    form.values = { f_signed: '01/02/2026' }
    setup([RIGHT])
    expect(pills()).toHaveLength(0)
  })

  it('tapping it fills the box with today’s date and the document has changes', async () => {
    const { current } = setup([DATE])
    expect(current().dirty).toBe(false)
    await userEvent.click(pills()[0])
    expect(current().doc!.fields.f_date).toBe('12/12/2026')
    expect(current().dirty).toBe(true)
    expect(screen.getByRole('textbox', { name: 'Date' })).toHaveValue('12/12/2026')
    expect(pills()).toHaveLength(0)
  })

  it('a date in three parts (month / day / year) gets one pill that fills each part', async () => {
    const part = (n: number, x: number): FormField => ({ name: `blank:p0:${n}@1`, label: `Date (part ${n})`, type: 'text', source: 0, box: { x, y: 0.1, w: 0.05, h: 0.02 } })
    const { current } = setup([part(1, 0.1), part(2, 0.2), part(3, 0.3)])
    expect(pills()).toHaveLength(1)
    await userEvent.click(pills()[0])
    expect(current().doc!.fields).toMatchObject({ 'blank:p0:1@1': '12', 'blank:p0:2@1': '12', 'blank:p0:3@1': '2026' })
    expect(pills()).toHaveLength(0)
  })

  it('writes a 2-digit year into a year part that takes only 2 digits', async () => {
    const part = (n: number, maxLength: number): FormField => ({ name: `d${n}`, label: `Date (part ${n})`, type: 'text', source: 0, box: { x: n / 10, y: 0.1, w: 0.05, h: 0.02 }, maxLength })
    const { current } = setup([part(1, 2), part(2, 2), part(3, 2)])
    await userEvent.click(pills()[0])
    expect(current().doc!.fields).toMatchObject({ d1: '12', d2: '12', d3: '26' })
  })

  it('writes digits only into a single date box too short for the slashes', async () => {
    const { current } = setup([{ ...DATE, maxLength: 8 }, { ...RIGHT, maxLength: 6 }])
    for (const pill of pills()) await userEvent.click(pill)
    expect(current().doc!.fields).toMatchObject({ f_date: '12122026', f_signed: '121226' })
  })

  it('lines up with the right end of a date box on the right half of the page', () => {
    setup([RIGHT])
    expect(pills()[0]).toHaveClass('is-end')
  })
})
