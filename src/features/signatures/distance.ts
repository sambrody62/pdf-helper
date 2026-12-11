// How far each pixel is from the nearest 0 pixel, counted in square steps
// (diagonal steps count as one). Two sweeps over the picture: O(pixels).

const FAR = 65535

/**
 * Square steps from each non-zero pixel of `mask` to the nearest zero pixel.
 * With `outsideIsZero`, the area past the picture's border counts as zero.
 */
export function squareDistance(mask: Uint8Array, w: number, h: number, outsideIsZero: boolean): Uint16Array {
  const d = new Uint16Array(w * h)
  const out = outsideIsZero ? 0 : FAR
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!mask[i]) continue
      const up = y > 0 ? d[i - w] : out, left = x > 0 ? d[i - 1] : out
      const upLeft = y > 0 && x > 0 ? d[i - w - 1] : out, upRight = y > 0 && x < w - 1 ? d[i - w + 1] : out
      d[i] = Math.min(FAR, Math.min(up, left, upLeft, upRight) + 1)
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!mask[i]) continue
      const down = y < h - 1 ? d[i + w] : out, right = x < w - 1 ? d[i + 1] : out
      const downRight = y < h - 1 && x < w - 1 ? d[i + w + 1] : out, downLeft = y < h - 1 && x > 0 ? d[i + w - 1] : out
      d[i] = Math.min(d[i], Math.min(down, right, downRight, downLeft) + 1)
    }
  }
  return d
}
