import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { DocProvider, useDoc } from './DocContext'
import type { DocAction } from './docReducer'
import { PanelProvider, usePanels } from './panels/PanelContext'
import { renderWithEscape } from './escape/testUtils'
import { StillEmptyStep } from './StillEmptyStep'
import { useSignLines } from './useFormFields'

vi.mock('./pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: () => {} }) }))
vi.mock('./useFormFields', async orig => ({ ...(await orig()), useSignLines: vi.fn(() => null) }))

afterEach(cleanup)

const asked: DocAction[] = [
  { type: 'markAsked', boxes: [{ name: 'county', label: 'County' }, { name: 'zip', label: 'ZIP code' }, { name: 'phone', label: 'Phone' }] },
  { type: 'setField', name: 'phone', value: '555' },
  { type: 'markLater', names: ['zip'] },
]

function Harness({ actions, way, onAnyway, onBack }: { actions: DocAction[]; way: 'save' | 'send'; onAnyway: () => void; onBack: () => void }) {
  const { state, dispatch } = useDoc()
  const { panel, show } = usePanels()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 })
    actions.forEach(dispatch)
    show({ id: 'send' })
  }, [dispatch, actions, show])
  if (!state.doc || !panel) return <p>No panel</p>
  return <section aria-label="Send"><StillEmptyStep way={way} onAnyway={onAnyway} onBack={onBack} /></section>
}

function setup(way: 'save' | 'send' = 'save', actions = asked) {
  const onAnyway = vi.fn()
  const onBack = vi.fn()
  const user = userEvent.setup()
  renderWithEscape(<DocProvider><PanelProvider><Harness actions={actions} way={way} onAnyway={onAnyway} onBack={onBack} /></PanelProvider></DocProvider>)
  return { user, onAnyway, onBack }
}

describe('StillEmptyStep', () => {
  it('lists an unsigned signature line as "Signature", marked when she said later', async () => {
    vi.mocked(useSignLines).mockReturnValue([{ name: 'sign:p0:2', label: 'Signature of applicant', source: 0, box: { x: 0.1, y: 0.9, w: 0.4, h: 0.02 } }])
    setup('save', [{ type: 'markLater', names: ['sign:p0:2'] }])
    const step = await screen.findByRole('group', { name: '1 box is still empty.' })
    expect(within(step).getAllByRole('listitem').map(r => r.textContent)).toEqual(['Signature · you said later'])
    vi.mocked(useSignLines).mockReturnValue(null)
  })

  it('says how many boxes are still empty, one row each, and marks the ones she said later', async () => {
    setup()
    const step = await screen.findByRole('group', { name: '2 boxes are still empty.' })
    expect(within(step).getByText('Tap one to fill it in. Or save it as it is.')).toBeInTheDocument()
    const rows = within(step).getAllByRole('listitem')
    expect(rows.map(r => r.textContent)).toEqual(['County', 'ZIP code · you said later'])
  })

  it('says "1 box" for one, and "send it" on the way to email', async () => {
    setup('send', [{ type: 'markLater', names: ['zip'] }])
    const step = await screen.findByRole('group', { name: '1 box is still empty.' })
    expect(within(step).getByText('Tap one to fill it in. Or send it as it is.')).toBeInTheDocument()
    expect(within(step).getByRole('button', { name: 'Send anyway' })).toBeInTheDocument()
  })

  it('the anyway button has focus first, and runs onAnyway; Back runs onBack', async () => {
    const { user, onAnyway, onBack } = setup()
    const anyway = await screen.findByRole('button', { name: 'Save anyway' })
    expect(anyway).toHaveFocus()
    await user.click(anyway)
    expect(onAnyway).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('tapping a row closes the panel and puts the cursor in that box', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    const box = document.createElement('input')
    box.dataset.field = 'zip'
    document.body.append(box)
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: /ZIP code/ }))
    expect(screen.queryByRole('group', { name: /still empty/ })).not.toBeInTheDocument()
    expect(screen.getByText('No panel')).toBeInTheDocument()
    await waitFor(() => expect(box).toHaveFocus())
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    box.remove()
  })

  it('lists a suggestion still waiting for her check, and tapping it puts the cursor in that box', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    const box = document.createElement('input')
    box.dataset.field = 'city'
    document.body.append(box)
    const { user } = setup('save', [{ type: 'suggest', rows: [{ name: 'city', value: 'Trenton', source: { kind: 'guess' } }] }])
    const step = await screen.findByRole('group', { name: '1 box is still empty.' })
    expect(within(step).getAllByRole('listitem').map(r => r.textContent)).toEqual(['city · check suggestion'])
    await user.click(within(step).getByRole('button', { name: /check suggestion/ }))
    await waitFor(() => expect(box).toHaveFocus())
    box.remove()
  })

  it('the anyway button can wait while the file is getting ready', async () => {
    const onAnyway = vi.fn()
    renderWithEscape(<DocProvider><PanelProvider><Waiting onAnyway={onAnyway} /></PanelProvider></DocProvider>)
    expect(await screen.findByRole('button', { name: 'Save anyway' })).toBeDisabled()
  })
})

function Waiting({ onAnyway }: { onAnyway: () => void }) {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 })
    dispatch({ type: 'markLater', names: ['zip'] })
  }, [dispatch])
  if (!state.doc) return null
  return <StillEmptyStep way="save" onAnyway={onAnyway} onBack={() => {}} disabled />
}
