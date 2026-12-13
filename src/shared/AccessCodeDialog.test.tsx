import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccessCodeDialog } from './AccessCodeDialog'
import { escapeFromBody, renderWithEscape, ToolLayer } from './escape/testUtils'

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('AccessCodeDialog (the old window around the access code step)', () => {
  it('shows the step in a window named "Access code", starting in the box', () => {
    renderWithEscape(<AccessCodeDialog onDone={vi.fn()} onCancel={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Access code' })
    expect(dialog).toHaveTextContent(/ask the person who set up/i)
    expect(screen.getByRole('textbox', { name: 'Access code' })).toHaveFocus()
  })

  it('is the top Escape layer: it closes even with focus on the page, and a picked tool stays', () => {
    const onClose = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><AccessCodeDialog onDone={vi.fn()} onCancel={onClose} /></>)
    escapeFromBody()
    expect(onClose).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })

  it('Cancel and Escape close it without reaching the rest of the app', async () => {
    const elsewhere = vi.fn()
    const onCancel = vi.fn()
    const user = userEvent.setup()
    renderWithEscape(<AccessCodeDialog onDone={vi.fn()} onCancel={onCancel} />)
    window.addEventListener('keydown', elsewhere)
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', elsewhere)
    expect(elsewhere).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(2)
  })
})
