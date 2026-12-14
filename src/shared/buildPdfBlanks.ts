// Her answers on blank lines (see blankLines.ts) become ordinary text marks,
// so they are drawn with the same turn-and-crop math as her text boxes. A box to
// tick found in a photo (a blank whose value is true) becomes a checkmark.
import { TALL, parseBlankName } from './blankLines'
import { BASELINE, safeText, type DrawKit } from './buildPdfOverlays'
import type { CheckOverlay, FieldValues, TextOverlay } from './types'

/** Space before the first letter, in PDF units. */
const PAD = 1

/** Text marks for her answers on one page's blank lines, shrunk to fit each line, and checks on boxes she ticked. */
export function blankTexts(
  values: FieldValues, source: number, pageId: string,
  size: { width: number; height: number }, kit: DrawKit,
): (TextOverlay | CheckOverlay)[] {
  const out: (TextOverlay | CheckOverlay)[] = []
  for (const [name, value] of Object.entries(values)) {
    const blank = parseBlankName(name)
    if (!blank || blank.source !== source) continue
    if (value === true) out.push({ id: name, pageId, kind: 'check', box: blank.box })
    if (typeof value !== 'string' || !value.trim()) continue
    const text = safeText(value.replace(/\s*[\r\n]+\s*/g, ' ').trim(), kit.charset)
    const { box } = blank
    const em = Array.from(text).reduce((n, c) => n + kit.font.widthOfTextAtSize(c, 1), 0)
    const room = box.w * size.width - 2 * PAD
    const pt = Math.min((box.h * size.height) / TALL, em > 0 ? room / em : Infinity)
    const bottom = (box.y + box.h) * size.height
    out.push({
      id: name, pageId, kind: 'text', text, fontSize: pt / size.height,
      box: { x: box.x + PAD / size.width, y: (bottom - BASELINE * pt) / size.height, w: box.w, h: box.h },
    })
  }
  return out
}
