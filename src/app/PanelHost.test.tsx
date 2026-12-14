import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocProvider } from '../shared/DocContext'
import { PanelProvider, usePanels } from '../shared/panels/PanelContext'
import { renderWithEscape } from '../shared/escape/testUtils'
import { PanelHost } from './PanelHost'
import { NoticeProvider } from '../shared/notice/NoticeContext'
import { getAccessCode, setAccessCode } from '../shared/aiService'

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
      <button type="button" onClick={() => show({ id: 'you' })}>Open You</button>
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
    expect(help).toHaveTextContent('Tap a blank spot to add text, a checkmark, or the date.')
    expect(help).toHaveTextContent('Date boxes have a Use today button.')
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

  it('Help can forget her answer about reading pictures, so she is asked again', async () => {
    localStorage.setItem('pdf-helper.read-pictures', 'no')
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    const help = screen.getByRole('complementary', { name: 'Help' })
    await user.click(within(help).getByRole('button', { name: 'Ask before reading a picture' }))
    expect(localStorage.getItem('pdf-helper.read-pictures')).toBeNull()
    expect(within(help).queryByRole('button', { name: 'Ask before reading a picture' })).not.toBeInTheDocument()
    expect(within(help).getByRole('status')).toHaveTextContent('We’ll ask before the AI reads a picture.')
  })

  it('Escape in Change access code cancels just the step; Help stays open', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    const help = screen.getByRole('complementary', { name: 'Help' })
    await user.click(within(help).getByRole('button', { name: 'Change access code' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('complementary', { name: 'Help' })).toBeInTheDocument()
    expect(within(help).getByRole('button', { name: 'Change access code' })).toHaveFocus()
  })

  it('Escape in the details form or a private number box cancels just that form; You stays open', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open You' }))
    const you = await screen.findByRole('complementary', { name: 'You' })
    await user.click(within(you).getByRole('button', { name: 'Add your details' }))
    await user.type(within(you).getByLabelText('Phone'), '555')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('complementary', { name: 'You' })).toBeInTheDocument()
    expect(within(you).queryByLabelText('Phone')).not.toBeInTheDocument()
    expect(localStorage.getItem('pdf-helper.my-details') ?? '').not.toContain('555')

    await user.click(within(you).getByRole('button', { name: 'Add Social Security number' }))
    await user.keyboard('123{Escape}')
    expect(screen.getByRole('complementary', { name: 'You' })).toBeInTheDocument()
    expect(within(you).getByRole('button', { name: 'Add Social Security number' })).toBeInTheDocument()
  })

  it('Change access code asks for the new code when one is saved', async () => {
    setAccessCode('old-code')
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Help' }))
    const help = screen.getByRole('complementary', { name: 'Help' })
    await user.click(within(help).getByRole('button', { name: 'Change access code' }))
    expect(help).toHaveTextContent('Type the new access code.')
    expect(help).not.toHaveTextContent('The AI needs an access code')
  })

  it('Welcome is a panel with Add a paper and Skip', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Open Welcome' }))
    const welcome = screen.getByRole('complementary', { name: 'Welcome' })
    await user.click(within(welcome).getByRole('button', { name: 'Add a paper' }))
    expect(screen.getByRole('complementary', { name: 'You' })).toBeInTheDocument()
  })
})
