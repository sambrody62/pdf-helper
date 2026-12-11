import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DrawPad } from './DrawPad'
import { drawPadToSignature } from './canvasGlue'

afterEach(cleanup)
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

vi.mock('./canvasGlue', () => ({ drawPadToSignature: vi.fn(), videoToSignature: vi.fn() }))

function stroke(pad: HTMLElement) {
  fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
  fireEvent.pointerMove(pad, { clientX: 40, clientY: 20, pointerId: 1 })
  fireEvent.pointerUp(pad, { pointerId: 1 })
}

describe('DrawPad', () => {
  it('"Use this" waits until something is drawn; "Clear" starts over', async () => {
    const user = userEvent.setup()
    render(<DrawPad onDone={vi.fn()} onBack={vi.fn()} />)
    const use = screen.getByRole('button', { name: 'Use this' })
    expect(use).toBeDisabled()
    stroke(screen.getByRole('img', { name: /draw your signature/i }))
    expect(use).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    expect(use).toBeDisabled()
  })

  it('hands back the drawn picture', async () => {
    vi.mocked(drawPadToSignature).mockReturnValue({ dataUrl: 'data:image/png;base64,X', aspect: 2 })
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<DrawPad onDone={onDone} onBack={vi.fn()} />)
    stroke(screen.getByRole('img', { name: /draw your signature/i }))
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(onDone).toHaveBeenCalledWith({ dataUrl: 'data:image/png;base64,X', aspect: 2 })
  })

  it('says what to do when the picture comes out empty', async () => {
    vi.mocked(drawPadToSignature).mockReturnValue(null)
    const onDone = vi.fn()
    const user = userEvent.setup()
    render(<DrawPad onDone={onDone} onBack={vi.fn()} />)
    stroke(screen.getByRole('img', { name: /draw your signature/i }))
    await user.click(screen.getByRole('button', { name: 'Use this' }))
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(/draw your signature in the box/i)
  })

  it('"Back" goes back', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup()
    render(<DrawPad onDone={vi.fn()} onBack={onBack} />)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('a second finger or a resting palm does not join up with the line being drawn', () => {
    const lineEnds: number[][] = []
    const ctx = new Proxy({}, {
      get: (_t, key) => key === 'quadraticCurveTo'
        ? (_cx: number, _cy: number, x: number, y: number) => lineEnds.push([x, y])
        : () => undefined,
      set: () => true,
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    render(<DrawPad onDone={vi.fn()} onBack={vi.fn()} />)
    const pad = screen.getByRole('img', { name: /draw your signature/i })
    fireEvent.pointerDown(pad, { clientX: 10, clientY: 10, pointerId: 1 })
    fireEvent.pointerDown(pad, { clientX: 200, clientY: 200, pointerId: 2 })
    lineEnds.length = 0
    fireEvent.pointerMove(pad, { clientX: 20, clientY: 10, pointerId: 1 })
    expect(lineEnds.some(([x, y]) => x > 100 || y > 100)).toBe(false)
  })
})
