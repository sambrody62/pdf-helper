import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccessCodeDialog } from './AccessCodeDialog'
import { escapeFromBody, renderWithEscape, ToolLayer } from './escape/testUtils'
import { useAccessCode } from './useAccessCode'
import { getAccessCode, setAccessCode } from './aiService'

const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubEnv('VITE_AI_SERVICE_URL', 'https://ai.example.com')
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  localStorage.clear()
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

function setup() {
  const onDone = vi.fn()
  const onCancel = vi.fn()
  const user = userEvent.setup()
  renderWithEscape(<AccessCodeDialog onDone={onDone} onCancel={onCancel} />)
  return { user, onDone, onCancel }
}

describe('AccessCodeDialog', () => {
  it('The shared Dialog is the top Escape layer: it closes even with focus on the page, and a picked tool stays', () => {
    const onClose = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><AccessCodeDialog onDone={vi.fn()} onCancel={onClose} /></>)
    escapeFromBody()
    expect(onClose).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })
  it('explains where the code comes from and starts in the box', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Access code' })).toHaveTextContent(/ask the person who set up/i)
    expect(screen.getByRole('textbox', { name: 'Access code' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Save code' })).toBeDisabled()
  })

  it('checks the code with the service, saves it and says done', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { ok: true }))
    const { user, onDone } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Access code' }), ' blue-fox ')
    await user.click(screen.getByRole('button', { name: 'Save code' }))
    expect(onDone).toHaveBeenCalledWith('blue-fox')
    expect(getAccessCode()).toBe('blue-fox')
    expect(fetchMock.mock.calls[0][1].headers['X-Access-Code']).toBe('blue-fox')
  })

  it('says so when the code is wrong, and saves nothing', async () => {
    fetchMock.mockReturnValueOnce(reply(401, { error: 'code' }))
    const { user, onDone } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Access code' }), 'nope{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent("That code didn't work. Check it and try again.")
    expect(onDone).not.toHaveBeenCalled()
    expect(getAccessCode()).toBeNull()
  })

  it('says what to do when the service cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const { user } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Access code' }), 'x{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(/internet/i)
  })

  it('Cancel and Escape close it without reaching the rest of the app', async () => {
    const elsewhere = vi.fn()
    window.addEventListener('keydown', elsewhere)
    const { user, onCancel } = setup()
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', elsewhere)
    expect(elsewhere).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(2)
  })
})

describe('useAccessCode', () => {
  it('follows the saved code', () => {
    const { result } = renderHook(() => useAccessCode())
    expect(result.current.code).toBeNull()
    act(() => setAccessCode('abc'))
    expect(result.current.code).toBe('abc')
    act(() => result.current.forget())
    expect(result.current.code).toBeNull()
  })
})
