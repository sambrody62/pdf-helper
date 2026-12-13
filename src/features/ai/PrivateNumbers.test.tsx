import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PrivateNumbers } from './PrivateNumbers'
import { loadDetails } from '../../shared/myDetails'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { LiveMessage } from '../../shared/pdf-ui'

const KEY = 'pdf-helper.my-details'
const fetchSpy = vi.fn()

beforeEach(() => {
  localStorage.clear()
  fetchSpy.mockReset()
  vi.stubGlobal('fetch', fetchSpy)
})
afterEach(() => vi.unstubAllGlobals())

function Message() { const { notice, dismiss } = useNotice(); return <LiveMessage notice={notice} onDismiss={dismiss} /> }
const show = () => {
  const user = userEvent.setup()
  render(<NoticeProvider><PrivateNumbers /><Message /></NoticeProvider>)
  return user
}
const row = (name: RegExp) => screen.getAllByRole('listitem').find(li => name.test(li.textContent ?? ''))!

describe('Private numbers', () => {
  it('shows saved numbers masked to the last 4, and Show/Hide toggles them', async () => {
    localStorage.setItem(KEY, JSON.stringify({ ssn: '123-45-6789', licenseNumber: 'D1234567', licenseState: 'MN' }))
    const user = show()
    expect(screen.getByText('•••-••-6789')).toBeInTheDocument()
    expect(screen.queryByText('123-45-6789')).not.toBeInTheDocument()
    expect(row(/Driver's license number/)).toHaveTextContent('••••4567 · MN')
    const toggle = screen.getByRole('button', { name: 'Show Social Security number' })
    await user.click(toggle)
    expect(screen.getByText('123-45-6789')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hide Social Security number' }))
    expect(screen.queryByText('123-45-6789')).not.toBeInTheDocument()
  })

  it('says "Not added" with an Add button, and the device-only promise', () => {
    show()
    expect(row(/EIN/)).toHaveTextContent('Not added')
    expect(screen.getByRole('button', { name: 'Add EIN (business tax ID)' })).toBeInTheDocument()
    expect(screen.getByText('Kept only on this device. Never sent anywhere.')).toBeInTheDocument()
  })

  it('needs exactly 9 digits for an SSN, and saves it on this device only', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Add Social Security number' }))
    const box = screen.getByLabelText(/^Social Security number/)
    expect(box).toHaveFocus()
    await user.type(box, '12345678')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(box, '9')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails().ssn).toBe('123-45-6789')
    expect(screen.getByText('•••-••-6789')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('needs exactly 9 digits for an EIN too', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Add EIN (business tax ID)' }))
    const box = screen.getByLabelText(/^EIN/)
    await user.type(box, '98765432100')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.clear(box)
    await user.type(box, '98-7654321')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails().ein).toBe('98-7654321')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('the typing box hides the number until she taps Show, and is no password box (Chrome never offers to save it)', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Add Social Security number' }))
    const box = screen.getByLabelText(/^Social Security number/)
    expect(box).toHaveAttribute('type', 'text')
    expect(box).toHaveAttribute('data-masked')
    expect(box).toHaveAttribute('autocomplete', 'off')
    await user.click(screen.getByRole('button', { name: 'Show' }))
    expect(box).not.toHaveAttribute('data-masked')
  })

  it('adds a driver\'s license with its state, and Cancel adds nothing', async () => {
    const user = show()
    await user.click(screen.getByRole('button', { name: "Add Driver's license number" }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(loadDetails().licenseNumber).toBe('')
    await user.click(screen.getByRole('button', { name: "Add Driver's license number" }))
    await user.type(screen.getByLabelText(/^Driver's license number/), 'd1234567')
    await user.selectOptions(screen.getByRole('combobox', { name: 'State' }), 'Minnesota')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails()).toMatchObject({ licenseNumber: 'D1234567', licenseState: 'MN' })
  })

  it('removes a number and keeps her other details', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Remove Social Security number' }))
    expect(within(row(/Social Security/)).getByText('Not added')).toBeInTheDocument()
    expect(loadDetails()).toMatchObject({ firstName: 'Jane', ssn: '' })
  })

  it('Undo in the message puts a removed number back', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Remove Social Security number' }))
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Social Security number removed.')
    await user.click(within(status).getByRole('button', { name: 'Undo' }))
    expect(loadDetails()).toMatchObject({ ssn: '123-45-6789' })
    expect(within(row(/Social Security/)).getByText('•••-••-6789')).toBeInTheDocument()
  })
})
