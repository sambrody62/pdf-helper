import { describe, it, expect } from 'vitest'
import { overlayForTool, signatureOnBox } from './overlayForTool'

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

  describe('on a blank line', () => {
    // A line box 0.026 tall: its writing is 0.02 tall (box height / TALL 1.3).
    const line = { x: 0.1, y: 0.5, w: 0.5, h: 0.026 }

    it('text placed on a blank line takes that line’s letter size and sits on it', () => {
      const o = overlayForTool({ kind: 'text' }, 'p', 0.3, 0.51, 0.77, new Date(), [line])!
      expect(o.kind === 'text' && o.fontSize).toBeCloseTo(0.02, 4)
      expect(o.box.x).toBeCloseTo(0.3)
      // Its letters stand on the line (baseline .95 of the letter size below the top), like typed answers.
      expect(o.box.y + 0.95 * 0.02).toBeCloseTo(line.y + line.h, 4)
    })

    it('a date placed on a blank line takes its size too', () => {
      const o = overlayForTool({ kind: 'date' }, 'p', 0.3, 0.52, 0.77, new Date(2026, 2, 4), [line])!
      expect(o.kind === 'text' && o.fontSize).toBeCloseTo(0.02, 4)
      expect(o.box.y + 0.95 * 0.02).toBeCloseTo(line.y + line.h, 4)
    })

    it('text away from every line keeps the usual size', () => {
      const o = overlayForTool({ kind: 'text' }, 'p', 0.3, 0.7, 0.77, new Date(), [line])!
      expect(o.kind === 'text' && o.fontSize).toBeCloseTo(0.016, 4)
      const past = overlayForTool({ kind: 'text' }, 'p', 0.8, 0.51, 0.77, new Date(), [line])!
      expect(past.kind === 'text' && past.fontSize).toBeCloseTo(0.016, 4)
    })
  })

  it('keeps the signature shape and stays on the page', () => {
    const o = overlayForTool({ kind: 'signature', dataUrl: 'data:x', aspect: 3 }, 'p', 0.99, 0.99, 0.75)!
    expect(o.kind === 'signature' && o.dataUrl).toBe('data:x')
    expect((o.box.w * 0.75) / o.box.h).toBeCloseTo(3)
    expect(o.box.x + o.box.w).toBeLessThanOrEqual(1)
    expect(o.box.y + o.box.h).toBeLessThanOrEqual(1)
  })
})

describe('signatureOnBox', () => {
  const line = { x: 0.5, y: 0.88, w: 0.42, h: 0.016 }
  it('sits the signature on the line, starting at its left end, sized to the line and the picture', () => {
    const o = signatureOnBox(line, 'p1', 'data:x', 3, 0.773)
    expect(o).toMatchObject({ kind: 'signature', pageId: 'p1', dataUrl: 'data:x' })
    expect(o.box.x).toBeGreaterThanOrEqual(line.x)
    expect(o.box.x + o.box.w).toBeLessThanOrEqual(line.x + line.w)
    expect(o.box.y + o.box.h).toBeGreaterThan(line.y + line.h - 0.005)
    expect(o.box.y + o.box.h).toBeLessThan(line.y + line.h + 0.01)
    expect((o.box.w / o.box.h) * 0.773).toBeCloseTo(3)
  })

  it('shrinks a wide signature to fit a short line', () => {
    const o = signatureOnBox({ x: 0.1, y: 0.5, w: 0.1, h: 0.016 }, 'p1', 'data:x', 8, 0.773)
    expect(o.box.w).toBeLessThanOrEqual(0.1)
    expect((o.box.w / o.box.h) * 0.773).toBeCloseTo(8)
  })
})
