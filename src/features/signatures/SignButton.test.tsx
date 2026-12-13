import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { SignButton, SignDialogHost } from './index'
import { resetMemoryDb } from './memoryDb.testutil'
import type { SavedSignature } from './types'
import { renderWithEscape } from '../../shared/escape/testUtils'

afterEach(cleanup)
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

vi.mock('../../shared/pdfjs', () => ({ loadPdf: vi.fn() }))
vi.mock('./signatureDb', () => import('./memoryDb.testutil'))
vi.mock('./canvasGlue', () => ({
  drawPadToSignature: vi.fn(() => ({ dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })),
  videoToSignature: vi.fn(),
}))

const PNG = 'data:image/png;base64,AAA'
const saved: SavedSignature = { id: 's1', name: 'Full name', dataUrl: PNG, aspect: 3, created: '2026-01-01T00:00:00.000Z' }

function ToolProbe() {
  const { state } = useDoc()
  return <output aria-label="tool">{JSON.stringify(state.tool)}</output>
}

function setup() {
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><SignButton /><ToolProbe /></DocProvider>)
  return user
}

beforeEach(() => resetMemoryDb([saved]))

describe('SignDialogHost', () => {
  it('shows the Sign window at once; picking a signature sets the tool and closes it', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderWithEscape(<DocProvider><SignDialogHost onClose={onClose} /><ToolProbe /></DocProvider>)
    await user.click(await within(screen.getByRole('dialog', { name: 'Sign' })).findByRole('button', { name: 'Full name' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(JSON.parse(screen.getByLabelText('tool').textContent!)).toEqual({ kind: 'signature', dataUrl: PNG, aspect: 3 })
  })
})

describe('SignButton', () => {
  it('opens a panel listing saved signatures', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    const dialog = screen.getByRole('dialog', { name: 'Sign' })
    expect(await within(dialog).findByRole('button', { name: 'Full name' })).toBeInTheDocument()
  })

  it('picking a saved signature sets the sign tool and closes the panel', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await user.click(await screen.findByRole('button', { name: 'Full name' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(JSON.parse(screen.getByLabelText('tool').textContent!)).toEqual({ kind: 'signature', dataUrl: PNG, aspect: 3 })
    expect(screen.getByRole('button', { name: 'Sign' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('closes with Escape and with the Close button', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await screen.findByRole('button', { name: 'Full name' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says so when there are no saved signatures yet', async () => {
    resetMemoryDb([])
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    expect(await screen.findByText(/no saved signatures yet/i)).toBeInTheDocument()
  })

  it('a drawn signature is saved, named and used', async () => {
    resetMemoryDb([])
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await user.click(await screen.findByRole('button', { name: 'Draw it' }))
    const pad = screen.getByRole('img', { name: /draw your signature/i })
    pad.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }))
    pad.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
    await user.click(await screen.findByRole('button', { name: 'Use this' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(JSON.parse(screen.getByLabelText('tool').textContent!)).toMatchObject({ dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    expect(await screen.findByRole('button', { name: 'Signature 1' })).toBeInTheDocument()
  })
})
