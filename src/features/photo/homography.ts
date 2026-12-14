// Perspective math for straightening a photo of a page: the 3x3 map
// (homography) between the paper's four corners and a flat rectangle.

export interface Pt { x: number; y: number }
/** Four corners: top left, top right, bottom right, bottom left. */
export type Quad = [Pt, Pt, Pt, Pt]
/** RGBA pixels, as canvas ImageData holds them. */
export interface Img { data: Uint8ClampedArray; width: number; height: number }

/** Solve a·x = b (Gaussian elimination, largest pivot first). Null when there is no single answer. */
function solve(a: number[][], b: number[]): number[] | null {
  const n = b.length
  const m = a.map((row, i) => [...row, b[i]])
  for (let col = 0; col < n; col++) {
    let best = col
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[best][col])) best = r
    if (Math.abs(m[best][col]) < 1e-9) return null
    ;[m[col], m[best]] = [m[best], m[col]]
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = m[r][col] / m[col][col]
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c]
    }
  }
  return m.map((row, i) => row[n] / row[i])
}

/** The 3x3 map (row by row, last entry 1) taking each `from` corner to the `to` corner in its place. */
export function homography(from: Quad, to: Quad): number[] | null {
  const a: number[][] = []
  const b: number[] = []
  from.forEach(({ x, y }, i) => {
    const { x: X, y: Y } = to[i]
    a.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X)
    a.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y)
  })
  const h = solve(a, b)
  return h && [...h, 1]
}

/** Where the map `h` puts the point (x, y). */
export function project(h: number[], x: number, y: number): Pt {
  const d = h[6] * x + h[7] * y + h[8]
  return { x: (h[0] * x + h[1] * y + h[2]) / d, y: (h[3] * x + h[4] * y + h[5]) / d }
}

/** One colour channel at a point between pixels, mixed from the four around it. */
function sample(src: Img, x: number, y: number, c: number): number {
  const x0 = Math.min(src.width - 1, Math.max(0, Math.floor(x))), y0 = Math.min(src.height - 1, Math.max(0, Math.floor(y)))
  const x1 = Math.min(src.width - 1, x0 + 1), y1 = Math.min(src.height - 1, y0 + 1)
  const fx = Math.min(1, Math.max(0, x - x0)), fy = Math.min(1, Math.max(0, y - y0))
  const at = (px: number, py: number) => src.data[(py * src.width + px) * 4 + c]
  const top = at(x0, y0) * (1 - fx) + at(x1, y0) * fx
  const bottom = at(x0, y1) * (1 - fx) + at(x1, y1) * fx
  return top * (1 - fy) + bottom * fy
}

/** The part of `src` inside `quad`, flattened to a `width`×`height` picture. */
export function warp(src: Img, quad: Quad, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  const rect: Quad = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
  const h = homography(rect, quad)
  if (!h) return out.fill(255)
  for (let v = 0; v < height; v++) {
    for (let u = 0; u < width; u++) {
      const p = project(h, u + 0.5, v + 0.5)
      const o = (v * width + u) * 4
      for (let c = 0; c < 3; c++) out[o + c] = sample(src, p.x - 0.5, p.y - 0.5, c)
      out[o + 3] = 255
    }
  }
  return out
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** Paper shapes (width / height) a page is snapped to when it is close: Letter and Legal, upright or on its side. */
const PAPER = [8.5 / 11, 8.5 / 14, 11 / 8.5, 14 / 8.5]
const SNAP = 0.08
/** No page is narrower than half its height, or wider than twice it. */
const NARROWEST = 0.5, WIDEST = 2

/** The flat page's shape (width / height, snapped to Letter or Legal when close) and its size in pixels, long side at most `maxSide`. */
export function pageShape([tl, tr, br, bl]: Quad, maxSide: number): { aspect: number; width: number; height: number } {
  const w = (dist(tl, tr) + dist(bl, br)) / 2
  const h = (dist(tl, bl) + dist(tr, br)) / 2
  const measured = Math.min(WIDEST, Math.max(NARROWEST, w / h))
  const aspect = PAPER.find(p => Math.abs(measured / p - 1) < SNAP) ?? measured
  const long = Math.min(maxSide, Math.round(Math.max(w, h)))
  return aspect <= 1
    ? { aspect, width: Math.round(long * aspect), height: long }
    : { aspect, width: long, height: Math.round(long / aspect) }
}
