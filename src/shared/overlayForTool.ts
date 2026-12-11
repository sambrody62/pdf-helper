import { todayText } from './dateTool'
import { newId } from './ids'
import type { Box, Overlay, Tool } from './types'

/** Starting letter size for typed text (fraction of page height) and its line height. */
const FONT = 0.016
const LINE = FONT * 1.4

const clamp = (v: number, size: number) => Math.max(0, Math.min(v, 1 - size))

function fit(x: number, y: number, w: number, h: number): Box {
  return { x: clamp(x, w), y: clamp(y, h), w, h }
}

/**
 * The new overlay a click at (x, y) creates with `tool`, or null.
 * x, y are page fractions; `aspect` is page width / height.
 */
export function overlayForTool(
  tool: Tool, pageId: string, x: number, y: number, aspect: number, now: Date = new Date(),
): Overlay | null {
  const id = newId()
  switch (tool.kind) {
    case 'select':
      return null
    case 'text':
      return { id, pageId, kind: 'text', text: '', fontSize: FONT, box: fit(x, y - LINE / 2, 0.3, LINE) }
    case 'date': {
      const text = todayText(now)
      // A rough Helvetica width; the text box grows to the real width once drawn.
      const w = (text.length * 0.6 * FONT) / aspect
      return { id, pageId, kind: 'text', text, fontSize: FONT, box: fit(x, y - LINE / 2, w, LINE) }
    }
    case 'check': {
      const h = 0.022
      const w = h / aspect
      return { id, pageId, kind: 'check', box: fit(x - w / 2, y - h / 2, w, h) }
    }
    case 'signature': {
      const w = 0.3
      const h = (w * aspect) / tool.aspect
      return { id, pageId, kind: 'signature', dataUrl: tool.dataUrl, box: fit(x - w / 2, y - h / 2, w, h) }
    }
  }
}
