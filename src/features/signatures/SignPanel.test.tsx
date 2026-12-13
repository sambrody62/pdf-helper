import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SignPanel } from './SignPanel'
import { escapeFromBody, renderWithEscape, ToolLayer } from '../../shared/escape/testUtils'
import { failMemoryAdds, memoryRows, resetMemoryDb } from './memoryDb.testutil'
import type { SavedSignature } from './types'

afterEach(cleanup)
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

vi.mock('./signatureDb', () => import('./memoryDb.testutil'))
vi.mock('./canvasGlue', () => ({
  drawPadToSignature: vi.fn(() => ({ dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })),
  videoToSignature: vi.fn(),
}))

const sig = (id: string, name: string): SavedSignature =>
  ({ id, name, dataUrl: `data:image/png;base64,${id}`, aspect: 3, created: `2026-01-0${id}T00:00:00.000Z` })

function setup() {
  const onPick = vi.fn()
  const onClose = vi.fn()
  const user = userEvent.setup()
  renderWithEscape(<SignPanel onPick={onPick} onClose={onClose} />)
  return { user, onPick, onClose }
}

async function drawAndUse(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Draw it' }))
  fireEvent.pointerDown(screen.getByRole('img', { name: /draw your signature/i }), { clientX: 5, clientY: 5 })
  await user.click(screen.getByRole('button', { name: 'Use this' }))
}

describe('SignPanel', () => {
  it('SignPanel is the top Escape layer: it closes even with focus on the page, and a picked tool stays', () => {
    const onClose = vi.fn()
    const tool = vi.fn()
    renderWithEscape(<><ToolLayer onEscape={tool} /><SignPanel onPick={vi.fn()} onClose={onClose} /></>)
    escapeFromBody()
    expect(onClose).toHaveBeenCalled()
    expect(tool).not.toHaveBeenCalled()
  })
  it('Escape still closes it after switching to the draw pad', async () => {
    resetMemoryDb([])
    const { user, onClose } = setup()
    await user.click(await screen.findByRole('button', { name: 'Draw it' }))
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('Escape still closes it after a signature is deleted', async () => {
    resetMemoryDb([sig('1', 'Full name')])
    const { user, onClose } = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Full name' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await screen.findByText(/no saved signatures yet/i)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('Escape does not reach the rest of the app', async () => {
    resetMemoryDb([])
    const elsewhere = vi.fn()
    window.addEventListener('keydown', elsewhere)
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Draw it' }))
    await user.keyboard('{Escape}')
    window.removeEventListener('keydown', elsewhere)
    expect(elsewhere).not.toHaveBeenCalled()
  })

  it('gives a new signature a name nobody else has', async () => {
    resetMemoryDb([sig('1', 'Signature 1'), sig('2', 'Signature 2')])
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Signature 1' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await drawAndUse(user)
    expect(memoryRows().map(r => r.name)).toEqual(['Signature 2', 'Signature 3'])
  })

  it('says so when a new signature could not be kept, and can still use it', async () => {
    resetMemoryDb([])
    failMemoryAdds()
    const { user, onPick } = setup()
    await drawAndUse(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't keep that signature/i)
    expect(onPick).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Use it anyway' }))
    expect(onPick).toHaveBeenCalledWith({ dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })
  })

  it('gets wider for the camera so the picture is bigger', async () => {
    resetMemoryDb([])
    const { user } = setup()
    const dialog = await screen.findByRole('dialog')
    expect(dialog).not.toHaveClass('sig-panel-wide')
    await user.click(await screen.findByRole('button', { name: 'Use the camera' }))
    expect(dialog).toHaveClass('sig-panel-wide')
  })
})
