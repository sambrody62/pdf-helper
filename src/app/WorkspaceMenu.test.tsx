import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../shared/factDb', () => import('../shared/factDb.memory.testutil'))

import { fakeFormPdf, live, openFromStart, pickFromMenu } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('temporary menu items that open a window', () => {
  it.each([
    ['Fill my details', 'Fill my details'],
    ['My details', 'My details'],
    ['My documents', 'My documents'],
    ['Email', 'Email this PDF'],
  ])('%s opens its window, which stays after the menu closes; closing it puts focus on More', async (item, title) => {
    const user = await openFromStart()
    await pickFromMenu(user, item)
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(await screen.findByRole('dialog', { name: title })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: title })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })
})

describe('temporary menu items that pick a tool', () => {
  it.each([
    ['Add text', 'text', /your words/],
    ['Add a checkmark', 'check', /checkmark goes/],
    ["Add today's date", 'date', /date goes/],
  ] as const)('%s picks the tool and says to tap the page', async (item, kind, words) => {
    const user = await openFromStart()
    await pickFromMenu(user, item)
    expect(live.state!.tool).toEqual({ kind })
    expect(screen.getByRole('status', { name: 'What to do next' })).toHaveTextContent(words)
  })
})
