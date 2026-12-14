import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { PanelProvider, usePanels } from './PanelContext'
import { renderWithEscape } from '../escape/testUtils'

afterEach(cleanup)

/** Shows the open panel's id and payload, plus a close button inside it, like a real panel. */
function Shown() {
  const { panel, close } = usePanels()
  if (!panel) return <p>No panel</p>
  return (
    <section aria-label={panel.id}>
      <p>{JSON.stringify(panel)}</p>
      <button type="button" onClick={() => close()}>Close it</button>
      <button type="button" onClick={() => close(false)}>Close quietly</button>
    </section>
  )
}

const opener: { show: ((p: { id: 'help' }) => void) | null } = { show: null }

function Openers() {
  const { show, toggle } = usePanels()
  opener.show = show
  const [gone, setGone] = useState(false)
  return (
    <>
      <div className="ph-dock"><button type="button">Fill</button></div>
      {!gone && <button type="button" onClick={() => show({ id: 'pages' })}>Pages</button>}
      <button type="button" onClick={() => show({ id: 'help' })}>Help</button>
      <button type="button" onClick={() => show({ id: 'sign', targetBox: 'x' })}>Sign</button>
      <button type="button" onClick={() => toggle({ id: 'help' })}>Toggle help</button>
      <button type="button" onClick={() => setGone(true)}>Remove Pages button</button>
    </>
  )
}

function setup() {
  const user = userEvent.setup()
  renderWithEscape(<PanelProvider><Openers /><Shown /></PanelProvider>)
  return user
}

const click = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole('button', { name }))

describe('panels', () => {
  it('opens only one panel at a time', async () => {
    const user = setup()
    await click(user, 'Pages')
    await click(user, 'Help')
    expect(screen.getByRole('region', { name: 'help' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'pages' })).not.toBeInTheDocument()
  })

  it('passes what the panel should do through to its body', async () => {
    const user = setup()
    await click(user, 'Sign')
    expect(screen.getByRole('region', { name: 'sign' })).toHaveTextContent('{"id":"sign","targetBox":"x"}')
  })

  it('closing returns focus to what opened the first panel in the chain', async () => {
    const user = setup()
    await click(user, 'Pages')
    await click(user, 'Help')
    await click(user, 'Close it')
    expect(screen.getByText('No panel')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pages' })).toHaveFocus()
  })

  it('when the opener is gone, focus goes to the first dock button', async () => {
    const user = setup()
    await click(user, 'Pages')
    await click(user, 'Remove Pages button')
    await click(user, 'Close it')
    expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus()
  })

  it('a hidden opener (the file chooser) hands focus to the first dock button', async () => {
    const user = setup()
    const chooser = document.createElement('input')
    chooser.type = 'file'
    chooser.hidden = true
    document.body.append(chooser)
    chooser.focus()
    act(() => { opener.show!({ id: 'help' }) })
    await click(user, 'Close it')
    expect(screen.getByRole('button', { name: 'Fill' })).toHaveFocus()
    chooser.remove()
  })

  it('close(false) leaves focus alone', async () => {
    const user = setup()
    await click(user, 'Pages')
    await click(user, 'Close quietly')
    expect(screen.getByRole('button', { name: 'Pages' })).not.toHaveFocus()
  })

  it('toggle opens a closed panel and closes an open one', async () => {
    const user = setup()
    await click(user, 'Toggle help')
    expect(screen.getByRole('region', { name: 'help' })).toBeInTheDocument()
    await click(user, 'Toggle help')
    expect(screen.getByText('No panel')).toBeInTheDocument()
  })

  it('Escape closes the open panel and focus goes back to its opener', async () => {
    const user = setup()
    await click(user, 'Help')
    await user.keyboard('{Escape}')
    expect(screen.getByText('No panel')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Help' })).toHaveFocus()
  })
})

describe('showIfNone', () => {
  it('opens a panel only when none is open, even before the screen catches up', () => {
    let api: ReturnType<typeof usePanels> | null = null
    function Grab() { api = usePanels(); return <p>{api.panel?.id ?? 'none'}</p> }
    renderWithEscape(<PanelProvider><Grab /></PanelProvider>)
    let shown: boolean[] = []
    act(() => {
      api!.show({ id: 'welcome' })
      shown = [api!.showIfNone({ id: 'read' })]
    })
    expect(shown).toEqual([false])
    expect(screen.getByText('welcome')).toBeInTheDocument()
    act(() => api!.close())
    act(() => { shown.push(api!.showIfNone({ id: 'read' })) })
    expect(shown).toEqual([false, true])
    expect(screen.getByText('read')).toBeInTheDocument()
  })
})
