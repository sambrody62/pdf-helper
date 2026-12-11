import { LineCapStyle, degrees, rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { CheckOverlay, Overlay, Rotation, SignatureOverlay, TextOverlay } from './types'

/** A page's crop box (PDF units, unrotated) and its own /Rotate. */
export interface PageFrame {
  cx: number
  cy: number
  w: number
  h: number
  rotation: Rotation
}

const INK = rgb(0.06, 0.09, 0.16)
/** Must match how the fill feature lays out a text box (line-height 1.4). */
const LINE_HEIGHT = 1.4
/** Where a text mark's first baseline sits below its top, in font sizes. */
export const BASELINE = 0.95

export function frameOf(page: PDFPage): PageFrame {
  const crop = page.getCropBox()
  const angle = ((page.getRotation().angle % 360) + 360) % 360
  return { cx: crop.x, cy: crop.y, w: crop.width, h: crop.height, rotation: (Math.round(angle / 90) * 90 % 360) as Rotation }
}

/** Size of the page as pdf.js shows it (own rotation applied). */
export function displaySize(f: PageFrame): { width: number; height: number } {
  const sideways = f.rotation === 90 || f.rotation === 270
  return sideways ? { width: f.h, height: f.w } : { width: f.w, height: f.h }
}

/** A point as seen (top-left origin, PDF units) → PDF user space. */
export function toPdf(f: PageFrame, u: number, v: number): { x: number; y: number } {
  switch (f.rotation) {
    case 0: return { x: f.cx + u, y: f.cy + f.h - v }
    case 90: return { x: f.cx + v, y: f.cy + u }
    case 180: return { x: f.cx + f.w - u, y: f.cy + v }
    case 270: return { x: f.cx + f.w - v, y: f.cy + f.h - u }
  }
}

/** Replace every character the font can't draw with "?". */
export function safeText(text: string, charset: Set<number>): string {
  return Array.from(text, c => (charset.has(c.codePointAt(0)!) ? c : '?')).join('')
}

export interface DrawKit {
  font: PDFFont
  charset: Set<number>
  image: (dataUrl: string) => Promise<PDFImage>
}

export function makeDrawKit(out: PDFDocument, font: PDFFont): DrawKit {
  const images = new Map<string, Promise<PDFImage>>()
  const image = (dataUrl: string) => {
    if (!images.has(dataUrl)) images.set(dataUrl, out.embedPng(dataUrl))
    return images.get(dataUrl)!
  }
  return { font, charset: new Set(font.getCharacterSet()), image }
}

function drawText(page: PDFPage, f: PageFrame, o: TextOverlay, kit: DrawKit) {
  const { width, height } = displaySize(f)
  const size = o.fontSize * height
  const lines = o.text.split('\n')
  lines.forEach((line, i) => {
    const at = toPdf(f, o.box.x * width, o.box.y * height + size * (LINE_HEIGHT * i + BASELINE))
    page.drawText(safeText(line, kit.charset), { ...at, size, font: kit.font, color: INK, rotate: degrees(f.rotation) })
  })
}

const TICK: [number, number][] = [[0.15, 0.55], [0.4, 0.82], [0.88, 0.18]]

function drawCheck(page: PDFPage, f: PageFrame, o: CheckOverlay) {
  const { width, height } = displaySize(f)
  const { x, y, w, h } = o.box
  const pts = TICK.map(([px, py]) => toPdf(f, (x + px * w) * width, (y + py * h) * height))
  const thickness = Math.max(1, 0.14 * Math.min(w * width, h * height))
  for (let i = 0; i < pts.length - 1; i++) {
    page.drawLine({ start: pts[i], end: pts[i + 1], thickness, color: INK, lineCap: LineCapStyle.Round })
  }
}

async function drawSignature(page: PDFPage, f: PageFrame, o: SignatureOverlay, kit: DrawKit) {
  const { width, height } = displaySize(f)
  const { x, y, w, h } = o.box
  const at = toPdf(f, x * width, (y + h) * height)
  page.drawImage(await kit.image(o.dataUrl), { ...at, width: w * width, height: h * height, rotate: degrees(f.rotation) })
}

/** Draw her text boxes, checkmarks and signatures onto one output page. */
export async function drawOverlays(page: PDFPage, overlays: Overlay[], kit: DrawKit): Promise<void> {
  const f = frameOf(page)
  for (const o of overlays) {
    if (o.kind === 'text') drawText(page, f, o, kit)
    else if (o.kind === 'check') drawCheck(page, f, o)
    else await drawSignature(page, f, o, kit)
  }
}
