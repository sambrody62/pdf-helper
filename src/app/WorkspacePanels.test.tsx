/// <reference types="node" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
vi.mock('../features/signatures/signatureDb', () => import('../features/signatures/memoryDb.testutil'))

import { fakeFormPdf, live, openFromStart, pickFromMenu, resizer } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(2)), destroy: vi.fn() }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const workspace = () => document.querySelector('.ph-workspace')!

describe('the edge panel', () => {
  it('Pages starts closed, and the old pages sidebar is gone', async () => {
    await openFromStart()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(show|hide) pages$/i })).not.toBeInTheDocument()
    expect(workspace()).not.toHaveAttribute('data-panel')
  })

  it('••• → Pages opens the Pages panel; Escape closes it and focus goes back to More', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Pages')
    const panel = screen.getByRole('complementary', { name: 'Pages' })
    expect(await within(panel).findAllByRole('listitem')).toHaveLength(2)
    expect(workspace()).toHaveAttribute('data-panel', 'pages')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
  })

  it('with the menu open over a panel, Escape closes the menu first', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Help')
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Help' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('"No, keep it" by Escape inside Pages keeps the panel open', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Pages')
    await user.click(await screen.findByRole('button', { name: 'Page 2' }))
    await user.click(screen.getByRole('button', { name: 'Delete page 2' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Delete page 2' })).toHaveFocus()
    expect(screen.getByRole('complementary', { name: 'Pages' })).toBeInTheDocument()
  })

  it('the dock Sign opens the Sign panel; Escape closes it and focus goes back to Sign', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    expect(screen.getByRole('complementary', { name: 'Sign' })).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign' })).toHaveFocus()
  })

  it('Escape in the draw pad closes Sign and keeps the picked tool, and goes no further', async () => {
    const user = await openFromStart()
    act(() => live.dispatch!({ type: 'setTool', tool: { kind: 'signature', dataUrl: 'data:,', aspect: 3 } }))
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await user.click(await screen.findByRole('button', { name: 'Draw it' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(live.state!.tool.kind).toBe('signature')
  })

  it('pressing Sign again closes the Sign panel', async () => {
    const user = await openFromStart()
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    await user.click(screen.getByRole('button', { name: 'Sign' }))
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('closing the PDF closes the panel, and the next PDF opens without it', async () => {
    const user = await openFromStart()
    await pickFromMenu(user, 'Pages')
    await pickFromMenu(user, 'Close PDF')
    await screen.findByRole('button', { name: 'Open a PDF' })
    await user.upload(screen.getByLabelText(/choose a pdf/i), new File(['%PDF-1.7\n'], 'b.pdf', { type: 'application/pdf' }))
    await screen.findByRole('group', { name: 'Document actions' })
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(live.state!.doc!.name).toBe('b.pdf')
  })
})

/**
 * jsdom lays nothing out, so the page column's width comes from the frame.css
 * numbers: 26 px stage padding each side, 386 px on the right with a panel open,
 * and a 360 px panel against the right edge. The paper is centred in the column.
 */
function layOut(windowWidth: number) {
  const column = () => windowWidth - 26 - (workspace().hasAttribute('data-panel') ? 386 : 26)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('page-column') ? column() : 0
  })
  return { column, panelLeft: windowWidth - 360 }
}

const widthOf = (el: HTMLElement) => parseFloat(el.style.width)

describe('the paper beside an open panel', () => {
  afterEach(() => vi.restoreAllMocks())

  // The paper is never wider than 712 px; at 1100 px the column with a panel open is only 688 px.
  for (const [width, after] of [[1366, 712], [1100, 688]]) {
    it(`at ${width} px, opening a panel refits the paper so it ends left of the panel`, async () => {
      const box = layOut(width)
      const user = await openFromStart()
      const sheet = await screen.findByRole('group', { name: 'Page 1' })
      act(() => resizer.resize())
      await waitFor(() => expect(widthOf(sheet)).toBeCloseTo(712, 0))
      await pickFromMenu(user, 'Help')
      act(() => resizer.resize())
      expect(widthOf(sheet)).toBeCloseTo(after, 0)
      expect(widthOf(sheet)).toBeLessThanOrEqual(box.column())
      // The paper is centred in the column, which starts after the 26 px stage padding.
      expect(26 + (box.column() + widthOf(sheet)) / 2).toBeLessThanOrEqual(box.panelLeft)
    })
  }

  const css = readFileSync(`${process.cwd()}/src/shared/pdf-ui/frame.css`, 'utf8')

  it('at 1100 px and wider, the stage makes room for the 360 px panel so the page shifts left', () => {
    expect(css).toMatch(/@media \(min-width: 1100px\)\s*\{\s*\.ph-workspace\[data-panel\] \.ph-stage\s*\{\s*padding-right: 386px;?\s*\}/)
  })

  it('the panel sits above the zoom pill, which floats at z-index 5', () => {
    const z = Number(css.match(/\.ph-workspace > \.ph-edge-panel\s*\{\s*z-index:\s*(\d+)/)?.[1])
    expect(z).toBeGreaterThan(5)
  })

  it('the wide camera view in Sign makes room too, so the photo never covers the paper', () => {
    const sig = readFileSync(`${process.cwd()}/src/features/signatures/signatures.css`, 'utf8')
    const beside = sig.match(/@media \(min-width: 1100px\) \{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(beside).toMatch(/\.ph-edge-panel:has\(\.sig-body-wide\) \{ width: var\(--sig-wide\); \}/)
    expect(beside).toMatch(/\.ph-workspace\[data-panel\]:has\(\.sig-body-wide\) \.ph-stage \{ padding-right: calc\(var\(--sig-wide\) \+ 26px\); \}/)
  })

  it('the ••• menu opens above an open panel, so every item can be tapped', () => {
    const menuCss = readFileSync(`${process.cwd()}/src/shared/pdf-ui/menu.css`, 'utf8')
    const header = readFileSync(`${process.cwd()}/src/shared/pdf-ui/workspace.css`, 'utf8').match(/\.ph-header \{[^}]*\}/)![0]
    const panelZ = Number(css.match(/\.ph-workspace > \.ph-edge-panel\s*\{\s*z-index:\s*(\d+)/)?.[1])
    const menuZ = Number(menuCss.match(/\.ph-menu-list \{[^}]*z-index:\s*(\d+)/)?.[1])
    expect(menuZ).toBeGreaterThan(panelZ)
    // The header must not trap the menu in a lower stacking layer.
    expect(header).not.toMatch(/z-index|isolation|transform|filter/)
  })
})
