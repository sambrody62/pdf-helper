import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccessCodeDialog } from './AccessCodeDialog'
import * as service from './aiService'

vi.mock('./aiService', () => ({ check: vi.fn(), setAccessCode: vi.fn() }))

describe('AccessCodeDialog (stub)', () => {
  beforeEach(() => vi.mocked(service.check).mockResolvedValue(true))

  it('saves a code that works', async () => {
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<AccessCodeDialog open onDone={onDone} onCancel={() => {}} />)
    await user.type(screen.getByRole('textbox', { name: 'Access code' }), 'abc')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(service.setAccessCode).toHaveBeenCalledWith('abc')
    expect(onDone).toHaveBeenCalled()
  })

  it('says what to do when the code is wrong', async () => {
    vi.mocked(service.check).mockResolvedValue(false)
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<AccessCodeDialog open onDone={onDone} onCancel={() => {}} />)
    await user.type(screen.getByRole('textbox', { name: 'Access code' }), 'bad')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn't work/)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('shows nothing when closed', () => {
    render(<AccessCodeDialog open={false} onDone={() => {}} onCancel={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
