import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, screen, within, fireEvent, createEvent, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithDoc } from './testHarness'
import { PageSidebar } from './index'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 3 }), destroy: () => {} }),
  renderPage: vi.fn(async () => ({ width: 100, height: 130 })),
  pageAspect: vi.fn(async () => 0.77),
}))

const items = () => screen.getAllByRole('listitem')

/** A stand-in for matchMedia's answer; `narrow` changes it the way a resize would. */
function fakeMedia(matches: boolean) {
  let listener: ((e: { matches: boolean }) => void) | null = null
  return {
    matches,
    addEventListener: (_: string, fn: typeof listener) => { listener = fn },
    removeEventListener: () => { listener = null },
    narrow: (now: boolean) => listener?.({ matches: now }),
  }
}

/** jsdom has no DragEvent, so clientY must be set on the event by hand. */
function dragAt(kind: 'dragOver' | 'drop', el: HTMLElement, clientY: number) {
  const ev = createEvent[kind](el)
  Object.defineProperty(ev, 'clientY', { value: clientY })
  fireEvent(el, ev)
}

describe('PageSidebar', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(cleanup)

  it('starts closed on a phone-sized screen, and opens with Show pages', async () => {
    vi.stubGlobal('matchMedia', (q: string) => fakeMedia(q === '(max-width: 620px)'))
    renderWithDoc(<PageSidebar />, 2)
    const show = await screen.findByRole('button', { name: 'Show pages' })
    expect(screen.queryByRole('list', { name: 'Pages' })).not.toBeInTheDocument()
    await userEvent.click(show)
    expect(await screen.findByRole('list', { name: 'Pages' })).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('starts open on a wide screen', async () => {
    vi.stubGlobal('matchMedia', () => fakeMedia(false))
    renderWithDoc(<PageSidebar />, 2)
    expect(await screen.findByRole('button', { name: 'Hide pages' })).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('closes when the window gets phone-narrow, so the paper keeps the width', async () => {
    const media = fakeMedia(false)
    vi.stubGlobal('matchMedia', () => media)
    renderWithDoc(<PageSidebar />, 2)
    await screen.findByRole('button', { name: 'Hide pages' })
    act(() => media.narrow(true))
    expect(await screen.findByRole('button', { name: 'Show pages' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Pages' })).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('lists every page in order with its number', async () => {
    renderWithDoc(<PageSidebar />, 3)
    const list = await screen.findByRole('list', { name: 'Pages' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(items()[0]).getByText('Page 1')).toBeInTheDocument()
    expect(within(items()[2]).getByText('Page 3')).toBeInTheDocument()
  })

  it('clicking a page scrolls that page into view', async () => {
    const h = renderWithDoc(<><div id="dummy" /><PageSidebar /></>, 3)
    const target = document.createElement('div')
    target.id = `page-${h.pageIds()[1]}`
    document.body.appendChild(target)
    await userEvent.click(await screen.findByRole('button', { name: 'Go to page 2' }))
    expect(target.scrollIntoView).toHaveBeenCalled()
    target.remove()
  })

  it('Turn rotates the page a quarter turn clockwise', async () => {
    const h = renderWithDoc(<PageSidebar />, 2)
    await userEvent.click(await screen.findByRole('button', { name: 'Turn page 2' }))
    expect(h.state().doc!.pages[1].rotation).toBe(90)
    expect(h.state().doc!.pages[0].rotation).toBe(0)
  })

  it('move down and move up change the order', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    const [a, b, c] = h.pageIds()
    await userEvent.click(await screen.findByRole('button', { name: 'Move page 1 down' }))
    expect(h.pageIds()).toEqual([b, a, c])
    await userEvent.click(screen.getByRole('button', { name: 'Move page 3 up' }))
    expect(h.pageIds()).toEqual([b, c, a])
  })

  it('first page cannot move up and last page cannot move down', async () => {
    renderWithDoc(<PageSidebar />, 2)
    expect(await screen.findByRole('button', { name: 'Move page 1 up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move page 2 down' })).toBeDisabled()
  })

  it('keeps keyboard focus on the moved page', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Move page 1 down' }))
    expect(screen.getByRole('button', { name: 'Move page 2 down' })).toHaveFocus()
  })

  it('Delete asks first, and "No" keeps the page', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 2' }))
    expect(screen.getByText('Delete page 2?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(h.pageIds()).toHaveLength(3)
    expect(screen.queryByText('Delete page 2?')).not.toBeInTheDocument()
  })

  it('Delete then "Yes" removes the page', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    const [a, , c] = h.pageIds()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(h.pageIds()).toEqual([a, c])
    expect(items()).toHaveLength(2)
  })

  it('the only page cannot be deleted and says why', async () => {
    renderWithDoc(<PageSidebar />, 1)
    expect(await screen.findByRole('button', { name: 'Delete page 1' })).toBeDisabled()
    expect(screen.getByText("You can't delete the only page.")).toBeInTheDocument()
  })

  it('drag and drop moves a page', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    const [a, b, c] = h.pageIds()
    await screen.findAllByRole('listitem')
    fireEvent.dragStart(items()[0])
    fireEvent.dragOver(items()[2], { clientY: 0 })
    fireEvent.drop(items()[2], { clientY: 0 })
    expect(h.pageIds()).toEqual([b, a, c])
  })

  it('dropping on the bottom half of a page puts it below that page', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    const [a, b, c] = h.pageIds()
    await screen.findAllByRole('listitem')
    const target = items()[1]
    target.getBoundingClientRect = () => ({ top: 100, height: 100 }) as DOMRect
    fireEvent.dragStart(items()[0])
    dragAt('dragOver', target, 180)
    dragAt('drop', target, 180)
    expect(h.pageIds()).toEqual([b, a, c])
  })

  it('a drop with no drag started from the list does nothing', async () => {
    const h = renderWithDoc(<PageSidebar />, 3)
    const before = h.pageIds()
    await screen.findAllByRole('listitem')
    fireEvent.drop(items()[2], { clientY: 0 })
    expect(h.pageIds()).toEqual(before)
  })

  it('moving the second page to the top keeps focus on its Down button', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Move page 2 up' }))
    expect(screen.getByRole('button', { name: 'Move page 1 down' })).toHaveFocus()
  })

  it('"No, keep it" puts focus back on the Delete button', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(screen.getByRole('button', { name: 'Delete page 2' })).toHaveFocus()
  })

  it('Esc puts focus back on the Delete button', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 2' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Delete page 2?')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete page 2' })).toHaveFocus()
  })

  it('after a delete, focus goes to the page that took its place', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(screen.getByRole('button', { name: 'Go to page 2' })).toHaveFocus()
  })

  it('after deleting the last page, focus goes to the new last page', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(screen.getByRole('button', { name: 'Go to page 2' })).toHaveFocus()
  })

  it('an open "Delete page?" question goes away once that page is the only one', async () => {
    renderWithDoc(<PageSidebar />, 2)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete page 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete page 2' }))
    const yes = screen.getAllByRole('button', { name: 'Yes, delete' })
    await userEvent.click(yes[1])
    expect(screen.queryByRole('button', { name: 'Yes, delete' })).not.toBeInTheDocument()
  })

  it('a dragged page carries no plain text that could be typed into a text box', async () => {
    renderWithDoc(<PageSidebar />, 3)
    await screen.findAllByRole('listitem')
    const setData = vi.fn()
    fireEvent.dragStart(items()[1], { dataTransfer: { setData, effectAllowed: '' } })
    expect(setData).toHaveBeenCalled()
    expect(setData.mock.calls.map(c => c[0])).not.toContain('text/plain')
  })

  it('can be hidden and shown again', async () => {
    renderWithDoc(<PageSidebar />, 2)
    await userEvent.click(await screen.findByRole('button', { name: 'Hide pages' }))
    expect(screen.queryByRole('list', { name: 'Pages' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show pages' }))
    expect(screen.getByRole('list', { name: 'Pages' })).toBeInTheDocument()
  })
})
