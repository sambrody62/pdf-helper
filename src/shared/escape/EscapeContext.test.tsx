import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { useEscapeLayer, type EscapeLayer } from './EscapeContext'
import { renderWithEscape } from './testUtils'

afterEach(cleanup)

function Layer({ layer, active = true, onEscape }: { layer: EscapeLayer; active?: boolean; onEscape: () => void }) {
  useEscapeLayer(layer, active, onEscape)
  return null
}

const escape = () => fireEvent.keyDown(document.body, { key: 'Escape' })

describe('Escape layers', () => {
  it('runs only the topmost active layer', () => {
    const tool = vi.fn()
    const dialog = vi.fn()
    const panel = vi.fn()
    renderWithEscape(<><Layer layer="tool" onEscape={tool} /><Layer layer="dialog" onEscape={dialog} /><Layer layer="panel" onEscape={panel} /></>)
    escape()
    expect(dialog).toHaveBeenCalledTimes(1)
    expect(panel).not.toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })

  it('ranks the menu above a panel', () => {
    const panel = vi.fn()
    const menu = vi.fn()
    renderWithEscape(<><Layer layer="menu" onEscape={menu} /><Layer layer="panel" onEscape={panel} /></>)
    escape()
    expect(menu).toHaveBeenCalledTimes(1)
    expect(panel).not.toHaveBeenCalled()
  })

  it('ranks the chooser on the paper above a panel, and below the menu', () => {
    const panel = vi.fn()
    const chooser = vi.fn()
    const menu = vi.fn()
    renderWithEscape(<><Layer layer="chooser" onEscape={chooser} /><Layer layer="panel" onEscape={panel} /></>)
    escape()
    expect(chooser).toHaveBeenCalledTimes(1)
    expect(panel).not.toHaveBeenCalled()
    cleanup()
    renderWithEscape(<><Layer layer="menu" onEscape={menu} /><Layer layer="chooser" onEscape={chooser} /></>)
    escape()
    expect(menu).toHaveBeenCalledTimes(1)
    expect(chooser).toHaveBeenCalledTimes(1)
  })

  it('skips a layer that is not active', () => {
    const tool = vi.fn()
    const dialog = vi.fn()
    renderWithEscape(<><Layer layer="tool" onEscape={tool} /><Layer layer="dialog" active={false} onEscape={dialog} /></>)
    escape()
    expect(dialog).not.toHaveBeenCalled()
    expect(tool).toHaveBeenCalledTimes(1)
  })

  it('with two of the same layer, the newer one goes first', () => {
    const first = vi.fn()
    const second = vi.fn()
    function Stack() {
      const [both, setBoth] = useState(false)
      return (
        <>
          <Layer layer="dialog" onEscape={first} />
          {both && <Layer layer="dialog" onEscape={second} />}
          <button type="button" onClick={() => setBoth(true)}>more</button>
        </>
      )
    }
    renderWithEscape(<Stack />)
    fireEvent.click(screen.getByRole('button', { name: 'more' }))
    escape()
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
  })

  it('stops the key there once a layer handled it', () => {
    const onWindow = vi.fn()
    window.addEventListener('keydown', onWindow)
    renderWithEscape(<Layer layer="dialog" onEscape={() => {}} />)
    escape()
    window.removeEventListener('keydown', onWindow)
    expect(onWindow).not.toHaveBeenCalled()
  })

  it('does nothing, and lets the key through, with nothing registered', () => {
    const onWindow = vi.fn()
    window.addEventListener('keydown', onWindow)
    renderWithEscape(<p>empty</p>)
    escape()
    window.removeEventListener('keydown', onWindow)
    expect(onWindow).toHaveBeenCalledTimes(1)
  })

  it('ignores other keys', () => {
    const dialog = vi.fn()
    renderWithEscape(<Layer layer="dialog" onEscape={dialog} />)
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(dialog).not.toHaveBeenCalled()
  })

  it('without a provider a layer is a harmless no-op', () => {
    const dialog = vi.fn()
    render(<Layer layer="dialog" onEscape={dialog} />)
    escape()
    expect(dialog).not.toHaveBeenCalled()
  })
})
