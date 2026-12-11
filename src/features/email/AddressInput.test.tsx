import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { AddressInput } from './AddressInput'

function Harness({ recent = [] as string[], start = [] as string[], onChange = vi.fn() }) {
  const [to, setTo] = useState(start)
  const [typed, setTyped] = useState('')
  return (
    <AddressInput
      to={to}
      typed={typed}
      recent={recent}
      onTyped={setTyped}
      onChange={next => { setTo(next); onChange(next) }}
    />
  )
}

afterEach(cleanup)

describe('AddressInput', () => {
  it('turns a typed address into a chip on Enter', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const box = screen.getByRole('textbox', { name: 'To' })
    await user.type(box, 'mom@example.com{Enter}')
    expect(screen.getByRole('button', { name: 'Remove mom@example.com' })).toBeInTheDocument()
    expect(box).toHaveValue('')
  })

  it('adds several at once with commas or spaces', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'a@x.com, b@x.com ')
    expect(onChange).toHaveBeenLastCalledWith(['a@x.com', 'b@x.com'])
  })

  it('adds the address when she leaves the box', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'c@x.com')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Remove c@x.com' })).toBeInTheDocument()
  })

  it('explains a bad address and keeps the text', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const box = screen.getByRole('textbox', { name: 'To' })
    await user.type(box, 'mom{Enter}')
    expect(screen.getByText(/doesn't look like an email address/)).toBeInTheDocument()
    expect(box).toHaveValue('mom')
  })

  it('removes a chip', async () => {
    const user = userEvent.setup()
    render(<Harness start={['a@x.com']} />)
    await user.click(screen.getByRole('button', { name: 'Remove a@x.com' }))
    expect(screen.queryByRole('button', { name: 'Remove a@x.com' })).not.toBeInTheDocument()
  })

  it('removes the last chip with Backspace in an empty box', async () => {
    const user = userEvent.setup()
    render(<Harness start={['a@x.com', 'b@x.com']} />)
    await user.type(screen.getByRole('textbox', { name: 'To' }), '{Backspace}')
    expect(screen.queryByRole('button', { name: 'Remove b@x.com' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove a@x.com' })).toBeInTheDocument()
  })

  it('suggests recent addresses and adds one on click', async () => {
    const user = userEvent.setup()
    render(<Harness recent={['mom@x.com', 'landlord@y.com']} />)
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'land')
    expect(screen.queryByRole('button', { name: 'Add mom@x.com' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add landlord@y.com' }))
    expect(screen.getByRole('button', { name: 'Remove landlord@y.com' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'To' })).toHaveValue('')
  })

  it('does not add the same address twice', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness start={['a@x.com']} onChange={onChange} />)
    await user.type(screen.getByRole('textbox', { name: 'To' }), 'A@x.com{Enter}')
    expect(onChange).toHaveBeenLastCalledWith(['a@x.com'])
  })
})
