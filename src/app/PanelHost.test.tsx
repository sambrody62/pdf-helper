import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocProvider } from '../shared/DocContext'
import { PanelProvider, usePanels } from '../shared/panels/PanelContext'
import { renderWithEscape } from '../shared/escape/testUtils'
import { PanelHost } from './PanelHost'

vi.mock('../shared/pdfjs', () => ({ loadPdf: vi.fn() }))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))

afterEach(cleanup)

function Openers() {
  const { show } = usePanels()
  return (
    <>
      <button type="button" onClick={() => show({ id: 'pages' })}>Open Pages</button>
      <button type="button" onClick={() => show({ id: 'help' })}>Open Help</button>
      <button type="button" onClick={() => show({ id: 'sign' })}>Open Sign</button>
    </>
  )
}

function setup() {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><PanelProvider><Openers /><PanelHost /></PanelProvider></DocProvider>)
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
})
