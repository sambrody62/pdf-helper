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
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), 'Jane Sample')
    await user.type(screen.getByRole('textbox', { name: 'Other things to know' }), 'Married')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(loadDetails()).toMatchObject({ name: 'Jane Sample', other: 'Married' })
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
