import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AiDialog } from './AiDialog'
import { escapeFromBody, renderWithEscape, ToolLayer } from '../../shared/escape/testUtils'

afterEach(cleanup)

describe('AiDialog', () => {
  it('Esc closes it and goes no further (a picked tool stays picked)', async () => {
    const onClose = vi.fn()
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    renderWithEscape(<AiDialog title="My details" onClose={onClose}><button type="button">Save</button></AiDialog>)
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(onClose).toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })

  it('AiDialog is the top Escape layer: it closes even with focus on the page, and a picked tool stays', () => {
    const onClose = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><AiDialog title="My details" onClose={onClose}><button type="button">Save</button></AiDialog></>)
    escapeFromBody()
    expect(onClose).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })
})
