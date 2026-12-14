// From a photo to a flat page: guess the corners on a small copy (fast on a
// Chromebook), then flatten the full-size photo and find its lines.
import type { PhotoLine } from '../../shared/photoLines'
import { findPaper } from './corners'
import { pageShape, warp, type Img, type Quad } from './homography'
import { findPhotoLines } from './lineFinder'
import { toGrey, whiten } from './levels'

/** Long side of the small copy the corners are looked for in. */
const FIND_SIDE = 480

/** A grey copy whose long side is at most `maxSide`, each pixel the average of the block it stands for. */
export function shrinkGrey(img: Img, maxSide: number): { grey: Uint8Array; width: number; height: number } {
  const step = Math.max(1, Math.ceil(Math.max(img.width, img.height) / maxSide))
  const width = Math.ceil(img.width / step), height = Math.ceil(img.height / step)
  const full = toGrey(img.data)
  const sum = new Float64Array(width * height), count = new Uint32Array(width * height)
  for (let y = 0; y < img.height; y++) {
    const row = Math.floor(y / step) * width
    for (let x = 0; x < img.width; x++) {
      const j = row + Math.floor(x / step)
      sum[j] += full[y * img.width + x]
      count[j]++
    }
  }
  return { grey: Uint8Array.from(sum, (s, j) => Math.round(s / count[j])), width, height }
}

/** The page's corners in the photo, or the whole photo when no page is found. */
export function guessCorners(img: Img): Quad {
  const small = shrinkGrey(img, FIND_SIDE)
  const found = findPaper(small.grey, small.width, small.height)
  const sx = img.width / small.width, sy = img.height / small.height
  if (found) return found.map(p => ({ x: p.x * sx, y: p.y * sy })) as Quad
  const { width: w, height: h } = img
  return [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]
}

/** Share of the page trimmed inside the corners, so corners a hair outside the paper leave no dark strip. */
const TRIM = 0.008

/** The corners moved a little toward the middle. */
function trimmed(quad: Quad): Quad {
  const cx = quad.reduce((s, p) => s + p.x, 0) / 4, cy = quad.reduce((s, p) => s + p.y, 0) / 4
  return quad.map(p => ({ x: p.x + (cx - p.x) * TRIM, y: p.y + (cy - p.y) * TRIM })) as Quad
}

/** The page inside `quad`, flattened (long side at most `maxSide`), whitened, with its blank lines. */
export function straightenPixels(img: Img, quad: Quad, maxSide: number): { pixels: Img; aspect: number; lines: PhotoLine[] } {
  const { aspect, width, height } = pageShape(quad, maxSide)
  const data = warp(img, trimmed(quad), width, height)
  whiten(data)
  const lines = findPhotoLines(toGrey(data), width, height)
  return { pixels: { data, width, height }, aspect, lines }
}
