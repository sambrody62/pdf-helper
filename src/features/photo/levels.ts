/** Each RGBA pixel's brightness, 0 black to 255 white. */
export function toGrey(data: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(data.length / 4)
  for (let i = 0; i < out.length; i++) {
    const o = i * 4
    out[i] = Math.round(0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2])
  }
  return out
}

/** Brightness below which `share` of the pixels fall. */
export function level(grey: Uint8Array, share: number): number {
  const hist = new Uint32Array(256)
  for (const v of grey) hist[v]++
  let seen = 0
  for (let v = 0; v < 256; v++) {
    seen += hist[v]
    if (seen >= share * grey.length) return v
  }
  return 255
}

/** Paper darker than this is too dark to tell from the table; it is left alone. */
const MIN_PAPER = 60

/** Brighten the picture so most of the paper turns white, for easier reading; black stays black. Changes `data` in place. */
export function whiten(data: Uint8ClampedArray): void {
  const paper = level(toGrey(data), 0.9)
  if (paper < MIN_PAPER || paper >= 255) return
  const scale = 255 / paper
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * scale
  }
}
