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
  it('fits the widest page (as shown) into the space, less the gutters', () => {
    const sizes = [{ width: 600, height: 800 }, { width: 400, height: 1000 }]
    // second page turned 90° is 1000 wide
    expect(fitWidthZoom(1032, sizes, [0, 90], 16)).toBeCloseTo(1)
  })
  it('falls back to 1 when the space is unknown', () => {
    expect(fitWidthZoom(0, [{ width: 600, height: 800 }], [0], 16)).toBe(1)
  })
  it('stays inside the zoom limits', () => {
    expect(fitWidthZoom(100000, [{ width: 600, height: 800 }], [0], 16)).toBe(MAX_ZOOM)
    expect(fitWidthZoom(40, [{ width: 600, height: 800 }], [0], 16)).toBe(MIN_ZOOM)
  })
})
