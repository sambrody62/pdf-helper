import { newId } from './ids'
import type { Box, Overlay, Tool } from './types'

const clamp = (v: number, size: number) => Math.max(0, Math.min(v, 1 - size))

function fit(x: number, y: number, w: number, h: number): Box {
  return { x: clamp(x, w), y: clamp(y, h), w, h }
}

/**
 * The new overlay a click at (x, y) creates with `tool`, or null.
 * x, y are page fractions; `aspect` is page width / height.
 */
export function overlayForTool(tool: Tool, pageId: string, x: number, y: number, aspect: number): Overlay | null {
  const id = newId()
  switch (tool.kind) {
    case 'select':
      return null
    case 'text': {
      const fontSize = 0.016
      const h = fontSize * 1.4
      return { id, pageId, kind: 'text', text: '', fontSize, box: fit(x, y - h / 2, 0.3, h) }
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
