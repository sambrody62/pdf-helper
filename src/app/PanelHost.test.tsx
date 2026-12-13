import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocProvider } from '../shared/DocContext'
import { PanelProvider, usePanels } from '../shared/panels/PanelContext'
import { renderWithEscape } from '../shared/escape/testUtils'
import { PanelHost } from './PanelHost'
import { NoticeProvider } from '../shared/notice/NoticeContext'
import { getAccessCode } from '../shared/aiService'

vi.mock('../shared/pdfjs', () => ({ loadPdf: vi.fn() }))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); localStorage.clear() })

function Openers() {
  const { show } = usePanels()
  return (
    <>
      <button type="button" onClick={() => show({ id: 'pages' })}>Open Pages</button>
      <button type="button" onClick={() => show({ id: 'help' })}>Open Help</button>
      <button type="button" onClick={() => show({ id: 'sign' })}>Open Sign</button>
      <button type="button" onClick={() => show({ id: 'welcome' })}>Open Welcome</button>
    </>
  )
}

function setup() {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><NoticeProvider><PanelProvider><Openers /><PanelHost /></PanelProvider></NoticeProvider></DocProvider>)
  return user
}

describe('PanelHost', () => {
  it('shows nothing while no panel is open', () => {
    setup()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('switching from Pages to Help moves focus into the Help panel', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Pages' }))
    expect(screen.getByRole('complementary', { name: 'Pages' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    expect(screen.queryByRole('complementary', { name: 'Pages' })).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Help' })).toHaveFocus()
  })

  it('opens Sign as a panel, not a window', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Sign' }))
    expect(screen.getByRole('complementary', { name: 'Sign' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the close button closes the panel', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    await user.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Help' })).toHaveFocus()
  })

  it('Help says where each thing lives now', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    const help = screen.getByRole('complementary', { name: 'Help' })
    for (const words of [/Fill/, /Sign/, /Send/, /Pages/, /Private numbers stay on this device/]) {
      expect(within(help).getAllByText(words).length).toBeGreaterThan(0)
    }
    expect(help).toHaveTextContent(/Send saves your PDF\. Its More button has Email/)
    expect(help).not.toHaveTextContent(/has Pages, Email/)
  })
  it('Help has "Change access code", which shows the access code step inside Help', async () => {
    vi.stubEnv('VITE_AI_SERVICE_URL', 'https://ai.example.com')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })))
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    const help = screen.getByRole('complementary', { name: 'Help' })
    await user.click(within(help).getByRole('button', { name: 'Change access code' }))
    const box = within(help).getByRole('textbox', { name: 'Access code' })
    expect(box).toHaveFocus()
    await user.click(within(help).getByRole('button', { name: 'Cancel' }))
    expect(within(help).getByRole('button', { name: 'Change access code' })).toHaveFocus()
    await user.click(within(help).getByRole('button', { name: 'Change access code' }))
    await user.type(within(help).getByRole('textbox', { name: 'Access code' }), 'new-code{Enter}')
    expect(await within(help).findByRole('button', { name: 'Change access code' })).toBeInTheDocument()
    expect(getAccessCode()).toBe('new-code')
  })

  it('Welcome is a panel with Add a paper and Skip', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Welcome' }))
    const welcome = screen.getByRole('complementary', { name: 'Welcome' })
    await user.click(within(welcome).getByRole('button', { name: 'Add a paper' }))
    expect(screen.getByRole('complementary', { name: 'You' })).toBeInTheDocument()
  })
})
