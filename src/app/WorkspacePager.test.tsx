import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))

import { fakeFormPdf, openFromStart } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(3)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const desk = () => document.querySelector('main.ph-desk')!
const touches = (...points: [number, number][]) => ({ touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) })

describe('the page counter', () => {
  it('sits beside the dock and reads "1 / 3"; tapping it shows Pages, and again hides it', async () => {
    const user = await openFromStart()
    const count = await screen.findByRole('button', { name: 'Page 1 of 3. Show pages.' })
    expect(count).toHaveTextContent('1 / 3')
    expect(count.closest('.ph-controls')).not.toBeNull()
    await user.click(count)
    expect(screen.getByRole('complementary', { name: 'Pages' })).toBeInTheDocument()
    await user.click(count)
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})

describe('pinching the paper', () => {
  it('two fingers moving more than 60 px closer show Pages', async () => {
    await openFromStart()
    fireEvent.touchStart(desk(), touches([100, 100], [300, 100]))
    fireEvent.touchMove(desk(), touches([130, 100], [270, 100]))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    fireEvent.touchMove(desk(), touches([140, 100], [200, 100]))
    expect(screen.getByRole('complementary', { name: 'Pages' })).toBeInTheDocument()
  })
})
