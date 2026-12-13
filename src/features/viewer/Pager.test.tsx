import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef } from 'react'
import { installFakeObserver } from './testHarness'
import { Pager } from './Pager'

let io: ReturnType<typeof installFakeObserver>
const scrolled = vi.fn()

function Desk({ ids, drawn = true, onShowPages = vi.fn() }: { ids: string[]; drawn?: boolean; onShowPages?: () => void }) {
  const desk = useRef<HTMLElement>(null)
  return (
    <>
      <main ref={desk}>{drawn && ids.map(id => <div key={id} id={`page-${id}`} />)}</main>
      <Pager pageIds={ids} scrollRoot={desk} onShowPages={onShowPages} />
    </>
  )
}

const page = (id: string) => document.getElementById(`page-${id}`)!
const count = () => screen.getByRole('button', { name: /^Page \d+ of \d+\. Show pages\.$/ })

beforeEach(() => {
  io = installFakeObserver()
  Element.prototype.scrollIntoView = function (this: Element) { scrolled(this.id) }
  scrolled.mockReset()
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('Pager', () => {
  it('shows "1 / 3" at first, and the count follows the page on screen', () => {
    render(<Desk ids={['a', 'b', 'c']} />)
    expect(count()).toHaveTextContent('1 / 3')
    expect(count()).toHaveAccessibleName('Page 1 of 3. Show pages.')
    act(() => { io.show(page('a'), false); io.show(page('b')) })
    expect(count()).toHaveTextContent('2 / 3')
    act(() => { io.show(page('c')) })
    // Two pages showing: the first of them counts.
    expect(count()).toHaveTextContent('2 / 3')
  })

  it('watches pages drawn after it', () => {
    const { rerender } = render(<Desk ids={['a', 'b']} drawn={false} />)
    rerender(<Desk ids={['a', 'b']} />)
    return vi.waitFor(() => {
      act(() => { io.show(page('b')) })
      expect(count()).toHaveTextContent('2 / 2')
    })
  })

  it('the arrows scroll to the next and previous page; Previous is off on the first page and Next on the last', async () => {
    render(<Desk ids={['a', 'b', 'c']} />)
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(scrolled).toHaveBeenLastCalledWith('page-b')
    act(() => { io.show(page('a'), false); io.show(page('c')) })
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(scrolled).toHaveBeenLastCalledWith('page-b')
  })

  it('a one-page document reads "1 page" with no arrows', () => {
    render(<Desk ids={['a']} />)
    expect(count()).toHaveTextContent('1 page')
    expect(count()).toHaveAccessibleName('Page 1 of 1. Show pages.')
    expect(screen.queryByRole('button', { name: /next page|previous page/i })).not.toBeInTheDocument()
  })

  it('the count shows the pages', async () => {
    const onShowPages = vi.fn()
    render(<Desk ids={['a', 'b']} onShowPages={onShowPages} />)
    await userEvent.click(count())
    expect(onShowPages).toHaveBeenCalledWith(count())
  })
})
