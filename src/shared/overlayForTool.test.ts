import { describe, it, expect } from 'vitest'
import { overlayForTool } from './overlayForTool'

describe('overlayForTool', () => {
  it('returns nothing for the select tool', () => {
    expect(overlayForTool({ kind: 'select' }, 'p', 0.5, 0.5, 0.77)).toBeNull()
  })

  it('places a text box with its top-left at the click', () => {
    const o = overlayForTool({ kind: 'text' }, 'p', 0.2, 0.3, 0.77)!
    expect(o.kind).toBe('text')
    expect(o.pageId).toBe('p')
    expect(o.box.x).toBeCloseTo(0.2)
    expect(o.box.y).toBeLessThan(0.3)
  })

  it('centres a square checkmark on the click on a portrait page', () => {
    const o = overlayForTool({ kind: 'check' }, 'p', 0.5, 0.5, 0.75)!
    expect(o.box.x + o.box.w / 2).toBeCloseTo(0.5)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.5)
    // square on paper: w * pageWidth == h * pageHeight
    expect(o.box.w * 0.75).toBeCloseTo(o.box.h)
  })

  it('places today’s date as words she can move, with the click at its left middle', () => {
    const o = overlayForTool({ kind: 'date' }, 'p', 0.2, 0.3, 0.77, new Date(2026, 2, 4))!
    expect(o.kind === 'text' && o.text).toBe('03/04/2026')
    expect(o.box.x).toBeCloseTo(0.2)
    expect(o.box.y + o.box.h / 2).toBeCloseTo(0.3)
    // wide enough for the date, but not the long empty Type text box
    expect(o.box.w).toBeGreaterThan(0.1)
    expect(o.box.w).toBeLessThan(0.3)
  })

  it('keeps a date near the right or bottom edge on the page', () => {
    const o = overlayForTool({ kind: 'date' }, 'p', 0.99, 0.995, 0.77, new Date(2026, 2, 4))!
    expect(o.box.x + o.box.w).toBeLessThanOrEqual(1)
    expect(o.box.y + o.box.h).toBeLessThanOrEqual(1)
    expect(o.box.x).toBeGreaterThanOrEqual(0)
  })

  it('keeps the signature shape and stays on the page', () => {
    const o = overlayForTool({ kind: 'signature', dataUrl: 'data:x', aspect: 3 }, 'p', 0.99, 0.99, 0.75)!
    expect(o.kind === 'signature' && o.dataUrl).toBe('data:x')
    expect((o.box.w * 0.75) / o.box.h).toBeCloseTo(3)
    expect(o.box.x + o.box.w).toBeLessThanOrEqual(1)
    expect(o.box.y + o.box.h).toBeLessThanOrEqual(1)
  })
})
