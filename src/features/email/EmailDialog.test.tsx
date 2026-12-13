import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EmailDialog } from './EmailDialog'
import { escapeFromBody, renderWithEscape, ToolLayer } from '../../shared/escape/testUtils'

afterEach(cleanup)

describe('EmailDialog', () => {
  it('Esc closes it and goes no further (a picked tool stays picked)', async () => {
    const onClose = vi.fn()
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    renderWithEscape(<EmailDialog filename="lease.pdf" subject="lease" pdf={{ status: 'loading' }} clientId="cid" onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    window.removeEventListener('keydown', onWindowKey)
    expect(onClose).toHaveBeenCalled()
    expect(onWindowKey).not.toHaveBeenCalled()
  })

  it('EmailDialog is the top Escape layer: it closes even with focus on the page, and a picked tool stays', () => {
    const onClose = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><EmailDialog filename="lease.pdf" subject="lease" pdf={{ status: 'loading' }} clientId="cid" onClose={onClose} /></>)
    escapeFromBody()
    expect(onClose).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })
})
