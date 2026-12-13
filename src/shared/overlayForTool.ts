import { TALL } from './blankLines'
import { BASELINE } from './buildPdfOverlays'
import { todayText } from './dateTool'
import { newId } from './ids'
import type { Box, Overlay, Tool } from './types'

/** Starting letter size for typed text (fraction of page height); a line of text is this × LEAD tall. */
const FONT = 0.016
const LEAD = 1.4

const clamp = (v: number, size: number) => Math.max(0, Math.min(v, 1 - size))

function fit(x: number, y: number, w: number, h: number): Box {
  return { x: clamp(x, w), y: clamp(y, h), w, h }
}

/** The blank line a tap at (x, y) lands on: within its span, and no more than half a line above or below it. */
function lineAt(lines: Box[], x: number, y: number): Box | undefined {
  return lines.find(l => x >= l.x - 0.02 && x <= l.x + l.w && y >= l.y - l.h / 2 && y <= l.y + l.h * 1.5)
}

/**
 * Words (typed text or today's date) at (x, y): on a blank line they take the line's letter size
 * and sit on it, as her answers on blank lines do; anywhere else they use the usual size.
 */
function words(text: string, pageId: string, x: number, y: number, aspect: number, lines: Box[], w?: number): Overlay {
  const line = lineAt(lines, x, y)
  const fontSize = line ? line.h / TALL : FONT
  const h = fontSize * LEAD
  // A rough Helvetica width; the text box grows to the real width once drawn.
  const width = w ?? (text.length * 0.6 * fontSize) / aspect
  const top = line ? line.y + line.h - BASELINE * fontSize : y - h / 2
  return { id: newId(), pageId, kind: 'text', text, fontSize, box: fit(x, top, width, h) }
}

/**
 * The new overlay a click at (x, y) creates with `tool`, or null.
 * x, y are page fractions; `aspect` is page width / height; `lines` are the page's blank lines.
 */
export function overlayForTool(
  tool: Tool, pageId: string, x: number, y: number, aspect: number, now: Date = new Date(), lines: Box[] = [],
): Overlay | null {
  switch (tool.kind) {
    case 'select':
      return null
    case 'text':
      return words('', pageId, x, y, aspect, lines, 0.3)
    case 'date':
      return words(todayText(now), pageId, x, y, aspect, lines)
    case 'check': {
      const h = 0.022
      const w = h / aspect
      return { id: newId(), pageId, kind: 'check', box: fit(x - w / 2, y - h / 2, w, h) }
    }
    case 'signature': {
      const w = 0.3
      const h = (w * aspect) / tool.aspect
      return { id: newId(), pageId, kind: 'signature', dataUrl: tool.dataUrl, box: fit(x - w / 2, y - h / 2, w, h) }
    }
  }
}

/** A signature is this many times as tall as the line it sits on, within these bounds (page fractions). */
const SIGN_TALL = 2.6
const SIGN_MIN = 0.03
const SIGN_MAX = 0.06
/** How far it starts in from the line's left end, and how far its bottom dips below the line. */
const SIGN_INSET = 0.01
const SIGN_DIP = 0.15

/**
 * Her signature placed on a signature line or box: from its left end, the bottom of the ink on the line,
 * sized to the line (smaller when the line is short). `imageAspect` and `pageAspect` are width / height.
 */
export function signatureOnBox(line: Box, pageId: string, dataUrl: string, imageAspect: number, pageAspect: number): Overlay {
  let h = Math.max(SIGN_MIN, Math.min(line.h * SIGN_TALL, SIGN_MAX))
  let w = (h * imageAspect) / pageAspect
  const room = Math.max(line.w - SIGN_INSET, line.w / 2)
  if (w > room) { w = room; h = (w * pageAspect) / imageAspect }
  const x = line.x + Math.min(SIGN_INSET, line.w - w)
  return { id: newId(), pageId, kind: 'signature', dataUrl, box: fit(x, line.y + line.h - h * (1 - SIGN_DIP), w, h) }
}
