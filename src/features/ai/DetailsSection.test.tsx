import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DetailsSection } from './DetailsSection'
import { loadDetails, saveDetails, EMPTY_DETAILS } from '../../shared/myDetails'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { LiveMessage } from '../../shared/pdf-ui'

const KEY = 'pdf-helper.my-details'
function Message() { const { notice, dismiss } = useNotice(); return <LiveMessage notice={notice} onDismiss={dismiss} /> }
const show = () => {
  const user = userEvent.setup()
  render(<NoticeProvider><DetailsSection /><Message /></NoticeProvider>)
  return user
}
const rowOf = (text: string) => screen.getByText(text).closest('li')!

beforeEach(() => localStorage.clear())

describe('Your details (the My details form as a section)', () => {
  it('says nothing is saved yet, and Add your details opens the form; saving shows rows marked as typed by her', async () => {
    const user = show()
    expect(screen.getByText(/nothing saved yet/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add your details' }))
    expect(screen.getByRole('textbox', { name: 'First name' })).toHaveFocus()
    await user.type(screen.getByRole('textbox', { name: 'First name' }), 'Jane')
    await user.type(screen.getByRole('textbox', { name: 'Last name' }), 'Sample')
    await user.type(screen.getByRole('textbox', { name: 'City' }), 'Trenton')
    await user.selectOptions(screen.getByRole('combobox', { name: 'State' }), 'New Jersey')
    await user.type(screen.getByRole('textbox', { name: 'Other things to know' }), 'Married')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails()).toMatchObject({ firstName: 'Jane', lastName: 'Sample', city: 'Trenton', state: 'NJ', other: 'Married' })
    expect(screen.queryByRole('textbox', { name: 'First name' })).not.toBeInTheDocument()
    expect(rowOf('Jane')).toHaveTextContent('First name · You typed this')
    expect(rowOf('New Jersey')).toHaveTextContent('State')
  })

  it('the pencil opens the form at that box, and saving changes it', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', phone: '555-1234' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Change Phone' }))
    const phone = screen.getByRole('textbox', { name: 'Phone' })
    expect(phone).toHaveFocus()
    await user.clear(phone)
    await user.type(phone, '555-9999')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails().phone).toBe('555-9999')
    expect(screen.getByText('555-9999')).toBeInTheDocument()
  })

  it('Cancel keeps the old details', async () => {
    localStorage.setItem(KEY, JSON.stringify({ phone: '555-1234' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Change Phone' }))
    await user.clear(screen.getByRole('textbox', { name: 'Phone' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(loadDetails().phone).toBe('555-1234')
    expect(screen.getByText('555-1234')).toBeInTheDocument()
  })

  it('X removes one detail', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', phone: '555-1234' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Remove Phone' }))
    expect(screen.queryByText('555-1234')).not.toBeInTheDocument()
    expect(loadDetails()).toMatchObject({ firstName: 'Jane', phone: '' })
  })

  it('Undo in the message puts a removed detail back', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', phone: '555-1234' }))
    const user = show()
    await user.click(screen.getByRole('button', { name: 'Remove Phone' }))
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Phone removed.')
    await user.click(within(status).getByRole('button', { name: 'Undo' }))
    expect(loadDetails()).toMatchObject({ phone: '555-1234' })
    expect(screen.getByText('555-1234')).toBeInTheDocument()
  })

  it('reads details saved the old way into the new boxes', async () => {
    localStorage.setItem(KEY, JSON.stringify({ name: 'Jane Q. Doe', address: '12 Elm St, Trenton, NJ 08608' }))
    const user = show()
    expect(rowOf('Q.')).toHaveTextContent('Middle name')
    await user.click(screen.getByRole('button', { name: 'Add or change details' }))
    expect(screen.getByRole('textbox', { name: 'ZIP code' })).toHaveValue('08608')
  })

  it('never shows private numbers, and saving keeps ones added while the form was open', async () => {
    localStorage.setItem(KEY, JSON.stringify({ firstName: 'Jane', ssn: '123-45-6789' }))
    const user = show()
    expect(screen.queryByText(/6789/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Change First name' }))
    saveDetails({ ...loadDetails(), ein: '98-7654321' })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadDetails()).toMatchObject({ ssn: '123-45-6789', ein: '98-7654321' })
    expect(screen.queryByLabelText(/Social Security/)).not.toBeInTheDocument()
  })

  it('shows the birthday the American way', () => {
    saveDetails({ ...EMPTY_DETAILS, birthday: '1988-03-14' })
    show()
    expect(rowOf('03/14/1988')).toHaveTextContent('Date of birth')
  })
})
