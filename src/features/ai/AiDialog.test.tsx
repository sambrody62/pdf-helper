import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AiDialog } from './AiDialog'

afterEach(cleanup)

describe('AiDialog', () => {
  it('Esc closes it and goes no further (a picked tool stays picked)', async () => {
    const onClose = vi.fn()
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    render(<AiDialog title="My details" onClose={onClose}><button type="button">Save</button></AiDialog>)
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(onClose).toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })
})
