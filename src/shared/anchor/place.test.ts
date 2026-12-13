import { describe, it, expect } from 'vitest'
import { placeCard, roomy, viewOf, type Box } from './place'

const box = (left: number, top: number, width: number, height: number): Box =>
  ({ left, top, width, height, right: left + width, bottom: top + height })

// A 1366 px wide screen: the desk below a 67 px header, the paper 712 px wide.
const stage = box(0, 67, 1366, 2000)
const view = { top: 79, bottom: 680, left: 12, right: 1354 }
const sheet = box(240, 120, 712, 920)
const field = (left: number, top = 300, width = 200) => box(left, top, width, 20)

describe('placeCard', () => {
  it('picks the right margin beside the paper when 272 px is free, up to 360 px wide', () => {
    const a = placeCard({ field: field(300), sheet, stage }, view, 300, 1366)
    expect(a.place).toBe('right')
    expect(a.left).toBe(952 + 14)
    expect(a.width).toBe(360)
    expect(a.top).toBe(300 - 22 - 67)
  })

  it('falls back right of the field, then left, then below, then above', () => {
    const narrow = { ...view, right: 900 }
    const wide = box(100, 120, 790, 920)
    expect(placeCard({ field: field(300), sheet: wide, stage }, narrow, 200, 1000).place).toBe('right')
    expect(placeCard({ field: field(500, 300, 200), sheet: wide, stage }, narrow, 200, 1000).place).toBe('left')
    const full = { ...narrow, left: 12, right: 700 }
    const sheet2 = box(12, 120, 688, 920)
    expect(placeCard({ field: field(150, 300, 400), sheet: sheet2, stage }, full, 200, 720).place).toBe('below')
    expect(placeCard({ field: field(150, 600, 400), sheet: sheet2, stage }, full, 200, 720).place).toBe('above')
  })

  it('goes inline under the box at 620 px or narrower, 8 px below it and as wide as the view', () => {
    const phone = { top: 60, bottom: 740, left: 12, right: 378 }
    const a = placeCard({ field: field(40, 300, 200), sheet: box(12, 70, 700, 900), stage: box(0, 50, 720, 2000) }, phone, 300, 390)
    expect(a.place).toBe('inline')
    expect(a.top).toBe(320 + 8 - 50)
    expect(a.left).toBe(12)
    expect(a.width).toBe(366)
    expect(a.reach).toBe(0)
  })

  it('keeps the card inside the view: a tall card moves up instead of running past the bottom', () => {
    const a = placeCard({ field: field(300, 600), sheet, stage }, view, 400, 1366)
    expect(a.top + stage.top + 400).toBeLessThanOrEqual(view.bottom)
  })

  it('the connector stops at the paper edge unless the box is within 7% of it', () => {
    const far = placeCard({ field: field(300), sheet, stage }, view, 300, 1366)
    expect(far.reach).toBe(14)
    const near = placeCard({ field: field(752), sheet, stage }, view, 300, 1366)
    expect(near.reach).toBe(966 - 952)
    const edge = placeCard({ field: field(700, 300, 230), sheet, stage }, view, 300, 1366)
    expect(edge.reach).toBe(966 - 930)
  })

  it('has no connector when the box is near the top or bottom of the card, or the card is below it', () => {
    expect(placeCard({ field: field(300, 79), sheet, stage }, view, 300, 1366).reach).toBe(0)
  })

  it('without a box on screen, sits at the top right of the view with no connector', () => {
    const a = placeCard({ field: null, sheet: null, stage }, view, 300, 1366)
    expect(a.place).toBe('free')
    expect(a.left + a.width).toBe(view.right)
    expect(a.reach).toBe(0)
  })
})

describe('roomy', () => {
  const desk = box(0, 67, 1366, 701)
  const dock = box(530, 670, 310, 56)

  it('beside the paper and clear of the dock, the card may use the whole desk height', () => {
    const a = roomy({ field: field(300, 500), sheet, stage }, view, desk, dock, 600, 1366)
    expect(a.maxHeight).toBe(desk.bottom - 12 - view.top)
  })

  it('never covers the dock: a card over it stops above it', () => {
    const narrow = { ...viewOf(desk, 1366, dock), right: 900 }
    const a = roomy({ field: field(550, 600, 100), sheet: box(100, 120, 790, 920), stage }, narrow, desk, dock, 200, 1000)
    const bottom = a.top + stage.top + Math.min(200, a.maxHeight)
    const overlaps = a.left < dock.right && a.left + a.width > dock.left
    expect(overlaps).toBe(true)
    expect(bottom).toBeLessThanOrEqual(dock.top)
  })
})
