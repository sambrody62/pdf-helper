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
function level(grey: Uint8Array, share: number): number {
  const hist = new Uint32Array(256)
  for (const v of grey) hist[v]++
  let seen = 0
  for (let v = 0; v < 256; v++) {
    seen += hist[v]
    if (seen >= share * grey.length) return v
  }
  return 255
}

/** Pictures with less spread than this between ink and paper are left alone. */
const MIN_SPREAD = 40

/** Stretch the picture so most of the paper turns white and the darkest ink black, for easier reading. Changes `data` in place. */
export function whiten(data: Uint8ClampedArray): void {
  const grey = toGrey(data)
  const ink = level(grey, 0.02), paper = level(grey, 0.9)
  if (paper - ink < MIN_SPREAD) return
  const scale = 255 / (paper - ink)
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) data[i + c] = (data[i + c] - ink) * scale
  }
}
