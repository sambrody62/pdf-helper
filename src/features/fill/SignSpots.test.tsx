import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { docReducer, type DocAction } from '../../shared/docReducer'
import type { SignLine } from '../../shared/blankLines'
import type { FormField } from '../../shared/types'
import { makeState, renderWithDoc } from './testHarness'
import { SignSpots } from './SignSpots'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)
const form = vi.hoisted(() => ({ lines: [] as SignLine[], fields: [] as FormField[] }))
vi.mock('../../shared/useFormFields', () => ({ useFormFields: () => form.fields, useSignLines: () => form.lines }))

const LINE: SignLine = { name: 'sign:p0:3', label: 'Signature of applicant', source: 0, box: { x: 0.1, y: 0.8, w: 0.4, h: 0.02 } }
const LAWYER: SignLine = { name: 'sign:p0:5', label: 'Signature of attorney', source: 0, box: { x: 0.1, y: 0.9, w: 0.4, h: 0.02 } }

function Panel() {
  const { panel } = usePanels()
  return <span aria-label="open panel">{JSON.stringify(panel)}</span>
}

/** `then` gets the page's id, for actions that place something on it. */
function setup(then: (pageId: string) => DocAction[] = () => [], fields: FormField[] = []) {
  form.lines = [LINE, LAWYER]
  form.fields = fields
  const start = makeState()
  const page = start.doc!.pages[0]
  const state = then(page.id).reduce(docReducer, start)
  renderWithDoc(<PanelProvider><Panel /><SignSpots page={page} size={{ width: 600, height: 800 }} /></PanelProvider>, state)
  return page
}

describe('SignSpots', () => {
  it('puts "Sign here" on her signature line, never a lawyer’s, and it opens the Sign panel pointed at that line', async () => {
    setup()
    const spots = screen.getAllByRole('button', { name: /^Sign here/ })
    expect(spots).toHaveLength(1)
    expect(spots[0]).toHaveAccessibleName('Sign here: Signature of applicant')
    expect(spots[0]).toHaveAttribute('data-field', 'sign:p0:3')
    await userEvent.setup().click(spots[0])
    expect(screen.getByLabelText('open panel')).toHaveTextContent(JSON.stringify({ id: 'sign', targetBox: 'sign:p0:3' }))
  })

  it('none on a line in a proof of service', () => {
    const date = (section: string): FormField => ({ name: 'd', label: 'Date', type: 'text', source: 0, section, box: { x: 0.6, y: 0.7, w: 0.2, h: 0.02 } })
    setup(undefined, [date('PROOF OF SERVICE BY FIRST-CLASS MAIL')])
    expect(screen.queryByRole('button', { name: /^Sign here/ })).not.toBeInTheDocument()
  })

  it('none on a line found just under the form’s own signature box', () => {
    setup(undefined, [{ name: 'sig', label: 'Signature', type: 'text', source: 0, box: { x: 0.1, y: 0.77, w: 0.4, h: 0.02 } }])
    expect(screen.queryByRole('button', { name: /^Sign here/ })).not.toBeInTheDocument()
  })

  it('goes away once a signature sits on the line', () => {
    setup(pageId => [{ type: 'addOverlay', overlay: { id: 's', kind: 'signature', pageId, dataUrl: '', box: { x: 0.15, y: 0.77, w: 0.2, h: 0.05 } } }])
    expect(screen.queryByRole('button', { name: /^Sign here/ })).not.toBeInTheDocument()
  })

  it('shows "Later" when she left it for later', () => {
    setup(() => [{ type: 'markLater', names: ['sign:p0:3'] }])
    expect(screen.getByRole('button', { name: /^Sign here/ })).toHaveAttribute('data-state', 'later')
  })
})
