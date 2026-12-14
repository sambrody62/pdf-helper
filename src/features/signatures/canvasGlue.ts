// Browser-only glue between canvases/video and the pure ink functions.
// jsdom can't draw, so tests mock this module; keep it thin.
import { extractInk, trimToInk, type InkImage } from './ink'
import type { SignatureImage } from './types'
import { GUIDE } from './guide'
import { drawTypedName, type TypedDeps } from './typedName'
import { fontFaces, type TypedStyle } from './typedStyles'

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

const FONT_URLS = import.meta.glob<string>('./fonts/*.woff2', { query: '?url', import: 'default', eager: true })
let fontsAdded = false

/** Adds the bundled handwriting fonts to the page once; the browser fetches each file only when its letters are used. */
export function addTypedFonts(): void {
  if (fontsAdded) return
  fontsAdded = true
  for (const face of fontFaces(file => FONT_URLS[`./fonts/${file}`])) {
    document.fonts.add(new FontFace(face.family, face.src, { unicodeRange: face.unicodeRange, display: 'block' }))
  }
}

/** Her name written in a bundled handwriting font. Null if a letter can't be written in it or nothing was drawn. */
export function typedSignature(name: string, style: TypedStyle) {
  addTypedFonts()
  return drawTypedName(name, style, typedDeps)
}
