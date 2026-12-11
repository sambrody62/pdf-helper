import { describe, expect, it } from 'vitest'
import { displaySize, safeText, toPdf, type PageFrame } from './buildPdfOverlays'

const frame = (rotation: PageFrame['rotation']): PageFrame => ({ cx: 10, cy: 20, w: 200, h: 400, rotation })

describe('displaySize', () => {
  it('swaps width and height for sideways pages', () => {
    expect(displaySize(frame(0))).toEqual({ width: 200, height: 400 })
    expect(displaySize(frame(90))).toEqual({ width: 400, height: 200 })
    expect(displaySize(frame(180))).toEqual({ width: 200, height: 400 })
    expect(displaySize(frame(270))).toEqual({ width: 400, height: 200 })
  })
})

describe('toPdf', () => {
  it('maps the top-left corner as seen to the right PDF corner for each own rotation', () => {
    expect(toPdf(frame(0), 0, 0)).toEqual({ x: 10, y: 420 })
    expect(toPdf(frame(90), 0, 0)).toEqual({ x: 10, y: 20 })
    expect(toPdf(frame(180), 0, 0)).toEqual({ x: 210, y: 20 })
    expect(toPdf(frame(270), 0, 0)).toEqual({ x: 210, y: 420 })
  })

  it('maps a point inside the page', () => {
    expect(toPdf(frame(0), 50, 100)).toEqual({ x: 60, y: 320 })
    expect(toPdf(frame(90), 50, 100)).toEqual({ x: 110, y: 70 })
    expect(toPdf(frame(180), 50, 100)).toEqual({ x: 160, y: 120 })
    expect(toPdf(frame(270), 50, 100)).toEqual({ x: 110, y: 370 })
  })
})

describe('safeText', () => {
  const charset = new Set([...'abc ?'].map(c => c.codePointAt(0)!))
  it('swaps letters the font lacks for a question mark', () => {
    expect(safeText('ab😀c', charset)).toBe('ab?c')
  })
})
