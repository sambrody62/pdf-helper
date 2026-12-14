// Browser glue: the page picture sent to the AI, at most 1400 px on its long side with each line's
// number written on it (markLines). jsdom can't draw, so tests mock this module; keep it thin.
import { toJpeg } from '../../../shared/paperInput'
import type { ReadPageLine } from '../../../shared/photoRead'
import { markLines } from './markLines'

/** Long side of the picture sent: clear print at a fraction of the tokens of a full-size page. */
const MAX_SIDE = 1400

/** The page's JPEG, shrunk and marked, as base64 (no "data:" prefix), small enough for the service. */
export async function pictureToSend(jpeg: Uint8Array, lines: ReadPageLine[]): Promise<string> {
  const bitmap = await createImageBitmap(new Blob([jpeg as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }))
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('No canvas to draw the page on')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  markLines(pixels, lines)
  ctx.putImageData(pixels, 0, 0)
  return toJpeg(canvas)
}
