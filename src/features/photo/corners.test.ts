import { describe, expect, it } from 'vitest'
import { findPaper, orderCorners, otsu, pageLike } from './corners'
import type { Pt, Quad } from './homography'

const W = 200, H = 160

/** Is p inside the convex polygon (corners in turning order)? */
function inside(p: Pt, poly: Pt[]): boolean {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const s = Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
    if (s !== 0 && sign !== 0 && s !== sign) return false
    if (s !== 0) sign = s
  }
  return true
}

/** A grey photo: dark table, light paper with the corners given, a few dark words on the paper. */
function photo(paper: Quad, table = 70) {
  const grey = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const on = inside({ x: x + 0.5, y: y + 0.5 }, paper)
      const word = on && y % 12 < 2 && x % 9 < 6
      grey[y * W + x] = word ? 30 : on ? 225 : table + ((x * 7 + y * 3) % 11)
    }
  }
  return grey
}

/** The corners turned by `deg` around the middle of the picture. */
function turned(w: number, h: number, deg: number): Quad {
  const r = (deg * Math.PI) / 180, cx = W / 2, cy = H / 2
  const at = (x: number, y: number) => ({ x: cx + x * Math.cos(r) - y * Math.sin(r), y: cy + x * Math.sin(r) + y * Math.cos(r) })
  return [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)]
}

function expectNear(found: Quad | null, want: Quad, within = 3) {
  expect(found).not.toBeNull()
  found!.forEach((p, i) => {
    expect(Math.abs(p.x - want[i].x)).toBeLessThanOrEqual(within)
    expect(Math.abs(p.y - want[i].y)).toBeLessThanOrEqual(within)
  })
}

describe('orderCorners', () => {
  it('puts dots she dragged past each other back in order, from the top left', () => {
    const crossed: Quad = [{ x: 10, y: 10 }, { x: 90, y: 90 }, { x: 90, y: 10 }, { x: 10, y: 90 }]
    expect(orderCorners(crossed)).toEqual([{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }])
  })
})

describe('pageLike', () => {
  const ok: Quad = [{ x: 40, y: 20 }, { x: 150, y: 30 }, { x: 160, y: 145 }, { x: 30, y: 135 }]
  it('takes four corners that make a page', () => {
    expect(pageLike(ok, W, H)).toBe(true)
  })
  it('refuses corners squeezed together, too small, long and thin, or bent inward', () => {
    expect(pageLike([ok[0], ok[0], ok[2], ok[3]], W, H)).toBe(false)
    expect(pageLike([{ x: 50, y: 50 }, { x: 60, y: 50 }, { x: 60, y: 62 }, { x: 50, y: 62 }], W, H)).toBe(false)
    expect(pageLike([{ x: 10, y: 70 }, { x: 190, y: 70 }, { x: 190, y: 90 }, { x: 10, y: 90 }], W, H)).toBe(false)
    expect(pageLike([{ x: 20, y: 20 }, { x: 180, y: 20 }, { x: 100, y: 40 }, { x: 20, y: 140 }], W, H)).toBe(false)
  })
})

describe('otsu', () => {
  it('splits dark from light halfway between them', () => {
    const grey = new Uint8Array(100).map((_, i) => (i < 50 ? 40 : 210))
    const t = otsu(grey)
    expect(t).toBeGreaterThanOrEqual(40)
    expect(t).toBeLessThan(210)
  })
})

describe('findPaper', () => {
  it('finds the corners of a page photographed at a slant', () => {
    const paper: Quad = [{ x: 40, y: 20 }, { x: 150, y: 30 }, { x: 160, y: 145 }, { x: 30, y: 135 }]
    expectNear(findPaper(photo(paper), W, H), paper)
  })

  it('names the corners from the top left even when the page is turned a lot', () => {
    expectNear(findPaper(photo(turned(100, 120, 30)), W, H), turned(100, 120, 30))
    expectNear(findPaper(photo(turned(100, 120, -25)), W, H), turned(100, 120, -25))
  })

  it('finds nothing in a picture with no paper', () => {
    const grey = new Uint8Array(W * H).map((_, i) => 60 + (i % 13))
    expect(findPaper(grey, W, H)).toBeNull()
  })

  it('finds nothing when the light patch is too small to be the page', () => {
    const tiny: Quad = [{ x: 90, y: 70 }, { x: 110, y: 70 }, { x: 110, y: 90 }, { x: 90, y: 90 }]
    expect(findPaper(photo(tiny), W, H)).toBeNull()
  })

  it('finds nothing when the light patch is not shaped like a page', () => {
    // An L shape: its four extreme points make a quad it only half fills.
    const grey = photo([{ x: 20, y: 20 }, { x: 60, y: 20 }, { x: 60, y: 150 }, { x: 20, y: 150 }])
    for (let y = 110; y < 150; y++) for (let x = 60; x < 190; x++) grey[y * W + x] = 225
    expect(findPaper(grey, W, H)).toBeNull()
  })
})
