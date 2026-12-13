import { describe, it, expect } from 'vitest'
import { fitWidthZoom, zoomIn, zoomOut, MIN_ZOOM, MAX_ZOOM } from './zoom'

describe('zoom steps', () => {
  it('zooms in to the next step', () => {
    expect(zoomIn(1)).toBe(1.25)
    expect(zoomIn(1.1)).toBe(1.25)
  })
  it('zooms out to the step below', () => {
    expect(zoomOut(1)).toBe(0.75)
    expect(zoomOut(1.1)).toBe(1)
  })
  it('stops at the ends', () => {
    expect(zoomIn(MAX_ZOOM)).toBe(MAX_ZOOM)
    expect(zoomOut(MIN_ZOOM)).toBe(MIN_ZOOM)
  })
})

describe('fitWidthZoom', () => {
  it('fits the widest page (as shown) into the space', () => {
    const sizes = [{ width: 600, height: 800 }, { width: 400, height: 1000 }]
    // second page turned 90° is 1000 wide; a wide cap keeps the space as the limit
    expect(fitWidthZoom(1000, sizes, [0, 90], 2000)).toBeCloseTo(1)
  })
  it('never makes the paper wider than the cap (712 px by default)', () => {
    expect(fitWidthZoom(1232, [{ width: 600, height: 800 }], [0])).toBeCloseTo(712 / 600)
    expect(fitWidthZoom(366, [{ width: 612, height: 792 }], [0])).toBeCloseTo(366 / 612)
  })
  it('falls back to 1 when the space is unknown', () => {
    expect(fitWidthZoom(0, [{ width: 600, height: 800 }], [0])).toBe(1)
  })
  it('stays inside the zoom limits', () => {
    expect(fitWidthZoom(100000, [{ width: 100, height: 800 }], [0], 100000)).toBe(MAX_ZOOM)
    expect(fitWidthZoom(40, [{ width: 600, height: 800 }], [0])).toBe(MIN_ZOOM)
  })
})
