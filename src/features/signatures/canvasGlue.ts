// Browser-only glue between canvases/video and the pure ink functions.
// jsdom can't draw, so tests mock this module; keep it thin.
import { extractInk, trimToInk, type InkImage } from './ink'
import type { SignatureImage } from './types'
import { GUIDE } from './guide'
import { drawTypedName, type TypedDeps } from './typedName'

const MAX_PHOTO_WIDTH = 1200
const PAD = 8

function toSignature(img: InkImage): SignatureImage | null {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0)
  return { dataUrl: canvas.toDataURL('image/png'), aspect: img.width / img.height }
}

/** The drawing on the pad, cropped to the ink. Null if nothing is drawn. */
export function drawPadToSignature(pad: HTMLCanvasElement): SignatureImage | null {
  const ctx = pad.getContext('2d')
  if (!ctx || !pad.width || !pad.height) return null
  const trimmed = trimToInk(ctx.getImageData(0, 0, pad.width, pad.height), PAD)
  return trimmed && toSignature(trimmed)
}

/** Grab the guide-box part of the camera picture and lift the ink off the paper. */
export function videoToSignature(video: HTMLVideoElement): SignatureImage | null {
  const vw = video.videoWidth, vh = video.videoHeight
  if (!vw || !vh) return null
  const sx = vw * GUIDE.x, sy = vh * GUIDE.y, sw = vw * GUIDE.w, sh = vh * GUIDE.h
  const scale = Math.min(1, MAX_PHOTO_WIDTH / sw)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw * scale)
  canvas.height = Math.round(sh * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  const ink = extractInk(ctx.getImageData(0, 0, canvas.width, canvas.height))
  const trimmed = trimToInk(ink, PAD)
  return trimmed && toSignature(trimmed)
}

const typedDeps: TypedDeps = {
  loadFont: (font, text) => document.fonts.load(font, text),
  makeCanvas: (width, height) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas.getContext('2d', { willReadFrequently: true })
  },
  encode: img => toSignature(img)?.dataUrl ?? null,
}

/** Her name written in a bundled handwriting font. Null if the font isn't ready or nothing was drawn. */
export const typedSignature = (name: string, family: string) => drawTypedName(name, family, typedDeps)
