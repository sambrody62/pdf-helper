import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from './DocContext'
import type { DocAction } from './docReducer'
import { stillEmpty, useStillEmpty } from './StillEmpty'
import type { OpenDoc } from './types'

vi.mock('./pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: () => {} }) }))

const base: OpenDoc = { name: 'a.pdf', bytes: new Uint8Array([1]), pages: [], overlays: [], fields: {}, askedFields: [], laterFields: [] }

describe('stillEmpty', () => {
  it('lists asked and later boxes with no answer, once each, in the order asked', () => {
    const doc: OpenDoc = {
      ...base,
      fields: { name: 'Jane', kids: false, zip: ' ' },
      askedFields: [{ name: 'county', label: 'County' }, { name: 'name', label: 'Name' }, { name: 'zip', label: 'ZIP' }, { name: 'kids', label: 'Kids' }],
      laterFields: ['zip', 'phone'],
    }
    expect(stillEmpty(doc)).toEqual([{ name: 'county', label: 'County' }, { name: 'zip', label: 'ZIP' }, { name: 'phone', label: 'phone' }])
  })
})

function Harness({ actions, go, anyway }: { actions: DocAction[]; go: () => void; anyway: string }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 })
    actions.forEach(dispatch)
  }, [dispatch, actions])
  const gate = useStillEmpty(anyway, go)
  if (!state.doc) return null
  return <><button type="button" onClick={gate.check}>Save</button>{gate.dialog}</>
}

const asked: DocAction[] = [
  { type: 'markAsked', boxes: [{ name: 'county', label: 'County' }, { name: 'zip', label: 'ZIP code' }, { name: 'phone', label: 'Phone' }] },
  { type: 'setField', name: 'phone', value: '555' },
]

describe('useStillEmpty', () => {
  afterEach(cleanup)

  it('goes straight on when every asked box has an answer', async () => {
    const go = vi.fn()
    const user = userEvent.setup()
    render(<DocProvider><Harness actions={[]} go={go} anyway="Save anyway" /></DocProvider>)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(go).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says how many boxes are still empty, and goes on with "Save anyway"', async () => {
    const go = vi.fn()
    const user = userEvent.setup()
    render(<DocProvider><Harness actions={asked} go={go} anyway="Save anyway" /></DocProvider>)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = screen.getByRole('dialog', { name: '2 boxes are still empty' })
    expect(within(dialog).getByRole('button', { name: 'County' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'ZIP code' })).toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Save anyway' }))
    expect(go).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says "1 box" for one, and Go back closes it without going on', async () => {
    const go = vi.fn()
    const user = userEvent.setup()
    render(<DocProvider><Harness actions={[{ type: 'markLater', names: ['zip'] }]} go={go} anyway="Send anyway" /></DocProvider>)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    const dialog = screen.getByRole('dialog', { name: '1 box is still empty' })
    expect(within(dialog).getByRole('button', { name: 'Send anyway' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Go back' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(go).not.toHaveBeenCalled()
  })

  it('jumps to a box she taps: closes the window and puts the cursor in the box', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    const box = document.createElement('input')
    box.dataset.field = 'zip'
    document.body.append(box)
    const user = userEvent.setup()
    render(<DocProvider><Harness actions={asked} go={vi.fn()} anyway="Save anyway" /></DocProvider>)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'ZIP code' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(box).toHaveFocus())
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    box.remove()
  })
})
