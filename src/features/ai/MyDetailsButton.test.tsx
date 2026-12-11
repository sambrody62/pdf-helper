import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MyDetailsButton } from './MyDetailsButton'
import { loadDetails } from './details'
import * as client from './helperClient'

vi.mock('./helperClient', () => ({ isHelperUp: vi.fn() }))
const HELPER_OFF = /Fill with AI.*needs the AI helper/

describe('MyDetailsButton', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(client.isHelperUp).mockResolvedValue(true)
  })
  afterEach(cleanup)

  it('opens a form, saves the details and closes', async () => {
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    const dialog = screen.getByRole('dialog', { name: 'My details' })
    expect(dialog).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'First name' }), 'Jane')
    await user.type(screen.getByRole('textbox', { name: 'Last name' }), 'Sample')
    await user.type(screen.getByRole('textbox', { name: 'City' }), 'Trenton')
    await user.selectOptions(screen.getByRole('combobox', { name: 'State' }), 'New Jersey')
    await user.type(screen.getByRole('textbox', { name: 'Other things to know' }), 'Married')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(loadDetails()).toMatchObject({ firstName: 'Jane', lastName: 'Sample', city: 'Trenton', state: 'NJ', other: 'Married' })
  })

  it('shows a saved Social Security number hidden, with a Show button', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ ssn: '123-45-6789' }))
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    expect(screen.getByText('Kept only on this Chromebook. Never sent anywhere.')).toBeInTheDocument()
    expect(screen.getByText('•••-••-6789')).toBeInTheDocument()
    expect(screen.queryByDisplayValue('123-45-6789')).not.toBeInTheDocument()
    screen.getByRole('button', { name: 'Show Social Security number' }).focus()
    await user.keyboard('{Enter}')
    const ssn = screen.getByRole('textbox', { name: 'Social Security number' })
    expect(ssn).toHaveFocus()
    await user.clear(ssn)
    await user.type(ssn, '987-65-4321')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails().ssn).toBe('987-65-4321')
  })

  it('reads details saved the old way into the new boxes', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ name: 'Jane Q. Doe', address: '12 Elm St, Trenton, NJ 08608' }))
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    expect(screen.getByRole('textbox', { name: 'Middle name' })).toHaveValue('Q.')
    expect(screen.getByRole('textbox', { name: 'ZIP code' })).toHaveValue('08608')
  })

  it('shows saved details next time and Cancel keeps the old ones', async () => {
    localStorage.setItem('pdf-helper.my-details', JSON.stringify({ phone: '555-1234' }))
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    const phone = screen.getByRole('textbox', { name: 'Phone' })
    expect(phone).toHaveValue('555-1234')
    await user.clear(phone)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(loadDetails().phone).toBe('555-1234')
  })

  it('closes with the Escape key', async () => {
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says in one line that Fill with AI needs the helper when it is off', async () => {
    vi.mocked(client.isHelperUp).mockResolvedValue(false)
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    expect(await screen.findByText(HELPER_OFF)).toBeInTheDocument()
  })

  it('does not show that line while the helper is on', async () => {
    const user = userEvent.setup()
    render(<MyDetailsButton />)
    await user.click(screen.getByRole('button', { name: 'My details' }))
    await waitFor(() => expect(client.isHelperUp).toHaveBeenCalled())
    expect(screen.queryByText(HELPER_OFF)).not.toBeInTheDocument()
  })
})
