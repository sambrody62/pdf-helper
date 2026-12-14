import { trimToInk, type InkImage } from './ink'
import type { SignatureImage } from './types'
import { canWrite, cleanName, type TypedStyle } from './typedStyles'

/** Letter size in canvas pixels: about 1 inch tall at 150 dpi on a signature line, sharp when printed. */
const SIZE = 160
const PAD = 8
/** The app's dark text colour, as drawn signatures use. */
const INK = '#0f172a'

interface TextCanvas {
  font: string
  fillStyle: string | CanvasGradient | CanvasPattern
  textBaseline: CanvasTextBaseline
  measureText(text: string): { width: number }
  fillText(text: string, x: number, y: number): void
  getImageData(x: number, y: number, w: number, h: number): InkImage
}

/** What drawing needs from the browser; tests pass fakes. */
export interface TypedDeps {
  /** Resolves with the font faces now ready (empty if none matched), like `document.fonts.load`. */
  loadFont: (font: string, text: string) => Promise<readonly unknown[]>
  /** A see-through canvas of this size, or null if it can't be made. */
  makeCanvas: (width: number, height: number) => TextCanvas | null
  /** PNG data URL of a picture. */
  encode: (img: InkImage) => string | null
}

const fontFor = (family: string) => `${SIZE}px "${family}"`

/** Only true once the font file itself is ready, so a stand-in font is never drawn. */
async function fontReady(deps: TypedDeps, font: string, text: string): Promise<boolean> {
  try {
    return (await deps.loadFont(font, text)).length > 0
  } catch {
    return false
  }
}

/**
 * True when the font really draws every letter. A letter it lacks is filled in by the stand-in after it,
 * so it measures differently with a narrow and a wide stand-in.
 */
function drawsEveryLetter(probe: TextCanvas, font: string, text: string): boolean {
  const width = (letter: string, standIn: string) => {
    probe.font = `${font}, ${standIn}`
    return probe.measureText(letter).width
  }
  return [...new Set(text.replace(/ /g, ''))].every(c => width(c, 'monospace') === width(c, 'serif'))
}

/**
 * Her name written in a handwriting font, cropped to the writing, on a see-through background.
 * Null if the name is empty, has a letter the style can't write, the font isn't ready or nothing was drawn.
 */
export async function drawTypedName(name: string, style: TypedStyle, deps: TypedDeps): Promise<SignatureImage | null> {
  const text = cleanName(name)
  const font = fontFor(style.family)
  if (!canWrite(style, text) || !(await fontReady(deps, font, text))) return null
  const probe = deps.makeCanvas(1, 1)
  if (!probe || !drawsEveryLetter(probe, font, text)) return null
  probe.font = font
  const width = Math.ceil(probe.measureText(text).width + SIZE)
  const height = Math.ceil(SIZE * 2)
  const ctx = deps.makeCanvas(width, height)
  if (!ctx) return null
  Object.assign(ctx, { font, fillStyle: INK, textBaseline: 'alphabetic' })
  ctx.fillText(text, SIZE / 2, Math.round(SIZE * 1.3))
  const trimmed = trimToInk(ctx.getImageData(0, 0, width, height), PAD)
  const dataUrl = trimmed && deps.encode(trimmed)
  return trimmed && dataUrl ? { dataUrl, aspect: trimmed.width / trimmed.height } : null
}
