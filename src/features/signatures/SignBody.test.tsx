import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderSignBody, signSeen } from './signBody.testutil'
import { failMemoryAdds, memoryRows, resetMemoryDb } from './memoryDb.testutil'
import type { SavedSignature } from './types'

afterEach(cleanup)
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

vi.mock('../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: () => {} }) }))
vi.mock('./signatureDb', () => import('./memoryDb.testutil'))
vi.mock('../../shared/useFormFields', () => ({
  useFormFields: () => [],
  useSignLines: () => [{ name: 'sign:p0:4', label: 'Signature of applicant', source: 0, box: { x: 0.5, y: 0.88, w: 0.42, h: 0.016 } }],
}))
vi.mock('./canvasGlue', () => ({
  drawPadToSignature: vi.fn(() => ({ dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })),
  videoToSignature: vi.fn(),
  typedSignature: vi.fn(async () => ({ dataUrl: 'data:image/png;base64,TYPED', aspect: 5 })),
  addTypedFonts: vi.fn(),
}))

const PNG = 'data:image/png;base64,AAA'
const sig = (id: string, name: string): SavedSignature =>
  ({ id, name, dataUrl: id === 's1' ? PNG : `data:image/png;base64,${id}`, aspect: 3, created: '2026-01-01T00:00:00.000Z' })

const tool = () => JSON.parse(screen.getByLabelText('tool').textContent!)
const openPanel = () => screen.getByLabelText('open panel').textContent

function setup() {
  const user = userEvent.setup()
  renderSignBody()
  return user
}

async function drawAndUse(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Draw it' }))
  fireEvent.pointerDown(screen.getByRole('img', { name: /draw your signature/i }), { clientX: 5, clientY: 5 })
  await user.click(screen.getByRole('button', { name: 'Use this' }))
}

describe('SignBody', () => {
  it('picking a saved signature sets the signature tool and closes the panel', async () => {
    resetMemoryDb([sig('s1', 'Full name')])
    const user = setup()
    expect(openPanel()).toBe('sign')
    await user.click(await screen.findByRole('button', { name: 'Full name' }))
    expect(tool()).toEqual({ kind: 'signature', dataUrl: PNG, aspect: 3 })
    expect(openPanel()).toBe('none')
  })

  it('says so when there are no saved signatures yet', async () => {
    resetMemoryDb([])
    setup()
    expect(await screen.findByText(/no saved signatures yet/i)).toBeInTheDocument()
  })

  it('has no Close button or backdrop of its own: the edge panel closes it', async () => {
    resetMemoryDb([])
    setup()
    await screen.findByText(/no saved signatures yet/i)
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a drawn signature is saved, named and used, and the panel closes', async () => {
    resetMemoryDb([])
    const user = setup()
    await drawAndUse(user)
    expect(tool()).toMatchObject({ kind: 'signature', dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })
    expect(openPanel()).toBe('none')
    expect(memoryRows().map(r => r.name)).toEqual(['Signature 1'])
  })

  it('the draw pad has a way back to the list', async () => {
    resetMemoryDb([])
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Draw it' }))
    expect(screen.getByRole('img', { name: /draw your signature/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /back/i }))
    expect(await screen.findByRole('button', { name: 'Draw it' })).toBeInTheDocument()
  })

  it('reaches the camera view, and marks the panel wide so the picture is bigger', async () => {
    resetMemoryDb([])
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Use the camera' }))
    expect(await screen.findByRole('button', { name: /back/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Draw it' })).not.toBeInTheDocument()
    expect(document.querySelector('.sig-body')).toHaveClass('sig-body-wide')
  })

  it('a typed name is saved like a drawn one and goes on the sign question\'s line', async () => {
    resetMemoryDb([])
    const user = userEvent.setup()
    renderSignBody('sign:p0:4')
    await user.click(await screen.findByRole('button', { name: 'Type your name' }))
    expect(document.querySelector('.sig-body')).not.toHaveClass('sig-body-wide')
    expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveFocus()
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), 'Ana Ruiz')
    await user.click(screen.getByRole('button', { name: 'Neat' }))
    await waitFor(() => expect(signSeen.doc?.overlays).toHaveLength(1))
    expect(signSeen.doc!.overlays[0]).toMatchObject({ kind: 'signature', dataUrl: 'data:image/png;base64,TYPED' })
    expect(memoryRows()).toEqual([expect.objectContaining({ name: 'Signature 1', dataUrl: 'data:image/png;base64,TYPED', aspect: 5 })])
    expect(openPanel()).toBe('none')
  })

  it('gives a new signature a name nobody else has', async () => {
    resetMemoryDb([sig('1', 'Signature 1'), sig('2', 'Signature 2')])
    const user = setup()
    await user.click(await screen.findByRole('button', { name: 'Delete Signature 1' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await drawAndUse(user)
    expect(memoryRows().map(r => r.name)).toEqual(['Signature 2', 'Signature 3'])
  })

  it('says so when a new signature could not be kept, and can still use it', async () => {
    resetMemoryDb([])
    failMemoryAdds()
    const user = setup()
    await drawAndUse(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't keep that signature/i)
    expect(openPanel()).toBe('sign')
    await user.click(screen.getByRole('button', { name: 'Use it anyway' }))
    expect(tool()).toEqual({ kind: 'signature', dataUrl: 'data:image/png;base64,DRAWN', aspect: 4 })
    expect(openPanel()).toBe('none')
  })

  it('from a sign question, puts the picked signature on its line and says it can be dragged', async () => {
    resetMemoryDb([sig('s1', 'Full name')])
    const user = userEvent.setup()
    renderSignBody('sign:p0:4')
    await user.click(await screen.findByRole('button', { name: 'Full name' }))
    await waitFor(() => expect(signSeen.doc?.overlays).toHaveLength(1))
    const [placed] = signSeen.doc!.overlays
    expect(placed).toMatchObject({ kind: 'signature', dataUrl: PNG, pageId: signSeen.doc!.pages[0].id })
    expect(placed.box.x).toBeGreaterThanOrEqual(0.5)
    expect(placed.box.y + placed.box.h).toBeCloseTo(0.896, 1)
    expect(tool()).toEqual({ kind: 'select' })
    expect(openPanel()).toBe('none')
    expect(screen.getByLabelText('message')).toHaveTextContent('Signature added. Drag it to move it.')
  })
})
