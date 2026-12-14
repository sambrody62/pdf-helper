import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeState, renderWithDoc } from './testHarness'
import { FormFieldLayer } from './FormFieldLayer'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { todayText } from '../../shared/dateTool'
import type { FieldValues, FormField } from '../../shared/types'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
const form = vi.hoisted(() => ({ fields: null as FormField[] | null, values: {} as FieldValues }))
vi.mock('../../shared/useFormFields', () => ({
  useFormFields: () => form.fields,
  useFormValues: () => form.values,
  useSignLines: () => [],
}))

const box = { x: 0.1, y: 0.2, w: 0.4, h: 0.02 }
const PHOTO: FormField = { name: 'blank:p0:1@1000,2000,4000,200', label: 'Blank 1 on page 1', type: 'text', source: 0, box, photo: true }
const PRINTED: FormField = { name: 'blank:p0:2@1000,5000,4000,200', label: 'Name', type: 'text', source: 0, box: { ...box, y: 0.5 } }

function PanelProbe() {
  const { panel } = usePanels()
  return <p>{panel ? `panel: ${JSON.stringify(panel)}` : 'no panel'}</p>
}

const READ: FormField = { ...PHOTO, name: 'blank:p0:3@1000,7000,4000,200', label: 'City', read: true, box: { ...box, y: 0.7 } }
const TICK: FormField = { name: 'blank:p0:901@1000,8000,200,150', label: 'Yes', type: 'checkbox', source: 0, box: { x: 0.1, y: 0.8, w: 0.02, h: 0.015 }, photo: true, read: true }

function setup() {
  form.fields = [PHOTO, PRINTED, READ, TICK]
  const state = makeState()
  const page = state.doc!.pages[0]
  return renderWithDoc(<PanelProvider><FormFieldLayer page={page} size={{ width: 600, height: 800 }} /><PanelProbe /></PanelProvider>, state)
}

describe('tapping a line found in a photo', () => {
  beforeEach(() => { form.values = {} })

  it('offers Type, Sign and Today\'s date for that line, and only for photo lines', async () => {
    setup()
    await userEvent.click(screen.getByRole('textbox', { name: 'Name' }))
    expect(screen.queryByRole('group', { name: 'Fill this line' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('textbox', { name: 'Blank 1 on page 1' }))
    const group = screen.getByRole('group', { name: 'Fill this line' })
    expect(Array.from(group.querySelectorAll('button')).map(b => b.textContent)).toEqual(['Type', 'Sign', 'Today’s date'])
  })

  it('a line the AI read is a box to type in, like a printed form’s, and a box to tick it saw is ticked with a tap', async () => {
    setup()
    await userEvent.click(screen.getByRole('textbox', { name: 'City' }))
    expect(screen.queryByRole('group', { name: 'Fill this line' })).not.toBeInTheDocument()
    await userEvent.keyboard('Eau Claire')
    expect(screen.getByRole('textbox', { name: 'City' })).toHaveValue('Eau Claire')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Yes' }))
    expect(screen.getByRole('checkbox', { name: 'Yes' })).toBeChecked()
  })

  it('"Type" leaves her typing on the line', async () => {
    setup()
    const line = screen.getByRole('textbox', { name: 'Blank 1 on page 1' })
    await userEvent.click(line)
    await userEvent.click(screen.getByRole('button', { name: 'Type' }))
    expect(line).toHaveFocus()
    expect(screen.queryByRole('group', { name: 'Fill this line' })).not.toBeInTheDocument()
    await userEvent.keyboard('Maria')
    expect(line).toHaveValue('Maria')
  })

  it('"Today\'s date" writes today on the line', async () => {
    const { current } = setup()
    await userEvent.click(screen.getByRole('textbox', { name: 'Blank 1 on page 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Today’s date' }))
    expect(current().doc!.fields[PHOTO.name]).toBe(todayText(new Date()))
  })

  it('"Sign" opens Sign aimed at that line', async () => {
    setup()
    await userEvent.click(screen.getByRole('textbox', { name: 'Blank 1 on page 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sign' }))
    expect(screen.getByText(`panel: ${JSON.stringify({ id: 'sign', targetBox: PHOTO.name })}`)).toBeInTheDocument()
  })

  it('stays away once the line has words', async () => {
    form.values = { [PHOTO.name]: 'Maria' }
    setup()
    await userEvent.click(screen.getByRole('textbox', { name: 'Blank 1 on page 1' }))
    expect(screen.queryByRole('group', { name: 'Fill this line' })).not.toBeInTheDocument()
  })
})
