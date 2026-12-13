import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within, fireEvent, createEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { renderWithDoc } from './testHarness'
import { usePanels } from '../../shared/panels/PanelContext'
import { PagesPanel } from './index'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 3 }), destroy: () => {} }),
  renderPage: vi.fn(async () => ({ width: 100, height: 130 })),
  pageAspect: vi.fn(async () => 0.77),
}))

const items = () => screen.getAllByRole('listitem')
const tile = (n: number) => screen.getByRole('button', { name: `Page ${n}` })
/** Picks page `n` so the action row works on it. */
async function pick(n: number) {
  await userEvent.click(await screen.findByRole('button', { name: `Page ${n}` }))
}

/** Opens the Pages panel and says which panel is open. */
function PanelProbe() {
  const { panel, show } = usePanels()
  useEffect(() => { show({ id: 'pages' }) }, [show])
  return <output aria-label="open panel">{panel?.id ?? 'none'}</output>
}

const media = (narrow: boolean) => (q: string) =>
  ({ matches: narrow && q === '(max-width: 1099px)', addEventListener() {}, removeEventListener() {} })

/** jsdom has no DragEvent, so clientX must be set on the event by hand. */
function dragAt(kind: 'dragOver' | 'drop', el: HTMLElement, clientX: number) {
  const ev = createEvent[kind](el)
  Object.defineProperty(ev, 'clientX', { value: clientX })
  fireEvent(el, ev)
}

describe('PagesPanel', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(cleanup)

  it('shows every page as a tile in order, with page 1 picked', async () => {
    renderWithDoc(<PagesPanel />, 3)
    const list = await screen.findByRole('list', { name: 'Pages' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(items()[0]).getByText('Page 1')).toBeInTheDocument()
    expect(within(items()[2]).getByText('Page 3')).toBeInTheDocument()
    expect(tile(1)).toHaveAttribute('aria-current', 'page')
    expect(tile(2)).not.toHaveAttribute('aria-current')
  })

  it('tapping a page picks it and scrolls it into view', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const target = document.createElement('div')
    target.id = `page-${h.pageIds()[1]}`
    document.body.appendChild(target)
    await pick(2)
    expect(target.scrollIntoView).toHaveBeenCalled()
    expect(tile(2)).toHaveAttribute('aria-current', 'page')
    expect(tile(1)).not.toHaveAttribute('aria-current')
    target.remove()
  })

  it('one row of buttons under the pages, in the order Turn, Up, Down, Delete', async () => {
    renderWithDoc(<PagesPanel />, 3)
    const row = await screen.findByRole('group', { name: 'Page 1 buttons' })
    expect(within(row).getAllByRole('button').map(b => b.getAttribute('aria-label')))
      .toEqual(['Turn page 1', 'Move page 1 up', 'Move page 1 down', 'Delete page 1'])
    expect(screen.getAllByRole('button', { name: /^Turn page/ })).toHaveLength(1)
  })

  it('Turn rotates the picked page a quarter turn clockwise', async () => {
    const h = renderWithDoc(<PagesPanel />, 2)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Turn page 2' }))
    expect(h.state().doc!.pages[1].rotation).toBe(90)
    expect(h.state().doc!.pages[0].rotation).toBe(0)
  })

  it('move down and move up change the order, and the moved page stays picked', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const [a, b, c] = h.pageIds()
    await userEvent.click(await screen.findByRole('button', { name: 'Move page 1 down' }))
    expect(h.pageIds()).toEqual([b, a, c])
    expect(tile(2)).toHaveAttribute('aria-current', 'page')
    await pick(3)
    await userEvent.click(screen.getByRole('button', { name: 'Move page 3 up' }))
    expect(h.pageIds()).toEqual([b, c, a])
  })

  it('first page cannot move up and last page cannot move down', async () => {
    renderWithDoc(<PagesPanel />, 2)
    expect(await screen.findByRole('button', { name: 'Move page 1 up' })).toBeDisabled()
    await pick(2)
    expect(screen.getByRole('button', { name: 'Move page 2 down' })).toBeDisabled()
  })

  it('keeps keyboard focus on the moved page', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Move page 1 down' }))
    expect(screen.getByRole('button', { name: 'Move page 2 down' })).toHaveFocus()
  })

  it('moving the second page to the top keeps focus on its Down button', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Move page 2 up' }))
    expect(screen.getByRole('button', { name: 'Move page 1 down' })).toHaveFocus()
  })

  it('Delete asks first, and "No" keeps the page', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    expect(screen.getByText('Delete page 2?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(h.pageIds()).toHaveLength(3)
    expect(screen.queryByText('Delete page 2?')).not.toBeInTheDocument()
  })

  it('Delete then "Yes" removes the page', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const [a, , c] = h.pageIds()
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(h.pageIds()).toEqual([a, c])
    expect(items()).toHaveLength(2)
  })

  it('the only page cannot be deleted and says why', async () => {
    renderWithDoc(<PagesPanel />, 1)
    expect(await screen.findByRole('button', { name: 'Delete page 1' })).toBeDisabled()
    expect(screen.getByText("You can't delete the only page.")).toBeInTheDocument()
  })

  it('"No, keep it" puts focus back on the Delete button', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(screen.getByRole('button', { name: 'Delete page 2' })).toHaveFocus()
  })

  it('Esc puts focus back on the Delete button', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Delete page 2?')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete page 2' })).toHaveFocus()
  })

  it('after a delete, the page that took its place is picked and has focus', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await pick(2)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(tile(2)).toHaveFocus()
    expect(tile(2)).toHaveAttribute('aria-current', 'page')
  })

  it('after deleting the last page, the new last page is picked and has focus', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await pick(3)
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(tile(2)).toHaveFocus()
    expect(tile(2)).toHaveAttribute('aria-current', 'page')
  })

  it('picking another page puts away an open "Delete page?" question', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 1' }))
    await pick(3)
    expect(screen.queryByRole('button', { name: 'Yes, delete' })).not.toBeInTheDocument()
  })

  it('drag and drop moves a page', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const [a, b, c] = h.pageIds()
    await screen.findAllByRole('listitem')
    fireEvent.dragStart(items()[0])
    fireEvent.dragOver(items()[2], { clientX: 0 })
    fireEvent.drop(items()[2], { clientX: 0 })
    expect(h.pageIds()).toEqual([b, a, c])
  })

  it('dropping on the right half of a page puts it after that page', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const [a, b, c] = h.pageIds()
    await screen.findAllByRole('listitem')
    const target = items()[1]
    target.getBoundingClientRect = () => ({ left: 100, width: 100 }) as DOMRect
    fireEvent.dragStart(items()[0])
    dragAt('dragOver', target, 180)
    dragAt('drop', target, 180)
    expect(h.pageIds()).toEqual([b, a, c])
  })

  it('a drop with no drag started from the list does nothing', async () => {
    const h = renderWithDoc(<PagesPanel />, 3)
    const before = h.pageIds()
    await screen.findAllByRole('listitem')
    fireEvent.drop(items()[2], { clientX: 0 })
    expect(h.pageIds()).toEqual(before)
  })

  it('a dragged page carries no plain text that could be typed into a text box', async () => {
    renderWithDoc(<PagesPanel />, 3)
    await screen.findAllByRole('listitem')
    const setData = vi.fn()
    fireEvent.dragStart(items()[1], { dataTransfer: { setData, effectAllowed: '' } })
    expect(setData).toHaveBeenCalled()
    expect(setData.mock.calls.map(c => c[0])).not.toContain('text/plain')
  })

  it('has no Hide or Show button: closing the panel hides the pages', async () => {
    renderWithDoc(<PagesPanel />, 2)
    await screen.findByRole('list', { name: 'Pages' })
    expect(screen.queryByRole('button', { name: /hide pages|show pages/i })).not.toBeInTheDocument()
  })

  it('where the panel covers the paper, tapping a page keeps the panel open with focus on that page', async () => {
    vi.stubGlobal('matchMedia', media(true))
    renderWithDoc(<><PanelProbe /><PagesPanel /></>, 3)
    expect(await screen.findByLabelText('open panel')).toHaveTextContent('pages')
    await pick(2)
    expect(screen.getByLabelText('open panel')).toHaveTextContent('pages')
    expect(tile(2)).toHaveFocus()
    expect(document.activeElement).not.toBe(document.body)
    vi.unstubAllGlobals()
  })
})
