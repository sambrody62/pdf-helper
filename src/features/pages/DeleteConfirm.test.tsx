import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeleteConfirm } from './DeleteConfirm'

afterEach(cleanup)

describe('DeleteConfirm', () => {
  it('Esc means "No" and goes no further (a picked tool stays picked)', async () => {
    const onNo = vi.fn()
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    render(<DeleteConfirm number={2} onYes={vi.fn()} onNo={onNo} />)
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(onNo).toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })
})
