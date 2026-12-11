import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EmailDialog } from './EmailDialog'

afterEach(cleanup)

describe('EmailDialog', () => {
  it('Esc closes it and goes no further (a picked tool stays picked)', async () => {
    const onClose = vi.fn()
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    render(<EmailDialog filename="lease.pdf" subject="lease" pdf={{ status: 'loading' }} clientId="cid" onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(onClose).toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })
})
