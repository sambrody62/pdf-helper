// A page made from a photo has no words for pdf.js to read, so the blank
// lines found in the photo travel inside the PDF: a JSON note in the file's
// info under PHOTO_LINES_KEY, one list per page. readBlanks turns them into
// drawn lines (Rule) and reads them like any other blank line.
import { PDFDict, PDFHexString, PDFName, PDFString, type PDFDocument } from 'pdf-lib'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Rule } from './blankRules'
import { apply, type Matrix } from './matrix'
import type { Box } from './types'
import { decodePageRead, type PageRead } from './photoRead'

/** A line in a photo: x1..x2 across and y (its top edge) down, as page fractions; `room` is the clear space over it, as a share of the page height. */
export interface PhotoLine { x1: number; x2: number; y: number; room: number }

export const PHOTO_LINES_KEY = 'PdfHelperPhotoLines'

/** Each page's lines; null for a page that did not come from a photo. */
export type PhotoPages = (PhotoLine[] | null)[]

/** Each page's reading by the AI (photoRead.ts), by page; null or missing for a page not read. */
export type PhotoReads = (PageRead | null)[]

/** Everything a photo PDF carries: each page's lines and what the AI read on them. */
export interface PhotoNote { pages: PhotoPages; read: PhotoReads }

/** The note for every page's lines (and what the AI read, once there is some), kept in the PDF's info. */
export const encodePhotoLines = (pages: PhotoPages, read: PhotoReads = []): string =>
  JSON.stringify(read.some(Boolean) ? { v: 1, pages, read } : { v: 1, pages })

const infoOf = (doc: PDFDocument) => doc.context.lookupMaybe(doc.context.trailerInfo.Info, PDFDict)

/** Keep every page's lines and readings in the PDF's info (pdf-lib makes the info when it creates a PDF). */
export function writePhotoLines(doc: PDFDocument, pages: PhotoPages, read: PhotoReads = []): void {
  infoOf(doc)?.set(PDFName.of(PHOTO_LINES_KEY), PDFHexString.fromText(encodePhotoLines(pages, read)))
}

const isLine = (l: unknown): l is PhotoLine =>
  !!l && typeof l === 'object' && ['x1', 'x2', 'y', 'room'].every(k => typeof (l as Record<string, unknown>)[k] === 'number')

const NO_NOTE: PhotoNote = { pages: [], read: [] }

function parse(note: unknown): { pages?: unknown; read?: unknown } {
  if (typeof note !== 'string') return {}
  try {
    const v = JSON.parse(note) as unknown
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {} // Not our note.
  }
}

/** Every page's lines and readings from the note; nothing from anything else. */
export function decodePhotoNote(note: unknown): PhotoNote {
  const { pages, read } = parse(note)
  if (!Array.isArray(pages)) return NO_NOTE
  return {
    pages: pages.map(p => (Array.isArray(p) ? p.filter(isLine) : null)),
    read: Array.isArray(read) ? read.map(decodePageRead) : [],
  }
}

/** Every page's lines from the note. */
export const decodePhotoLines = (note: unknown): PhotoPages => decodePhotoNote(note).pages

/** What a photo PDF carries (read with pdf.js); nothing for any other PDF. */
export async function readPhotoInfo(pdf: PDFDocumentProxy): Promise<PhotoNote> {
  const { info } = await pdf.getMetadata()
  const custom = (info as { Custom?: Map<string, unknown> | Record<string, unknown> }).Custom
  return decodePhotoNote(custom instanceof Map ? custom.get(PHOTO_LINES_KEY) : custom?.[PHOTO_LINES_KEY])
}

/** The lines a photo PDF carries, per page; empty for any other PDF. */
export const readPhotoLines = async (pdf: PDFDocumentProxy): Promise<PhotoPages> => (await readPhotoInfo(pdf)).pages

/** The same note, read with pdf-lib (building the saved copy). */
export function readPhotoNote(doc: PDFDocument): PhotoNote {
  const note = infoOf(doc)?.lookupMaybe(PDFName.of(PHOTO_LINES_KEY), PDFString, PDFHexString)
  return decodePhotoNote(note?.decodeText())
}

/** Writing on a photo line is this share of the clear room over it, kept between the sizes printed forms use. */
const ROOM_SHARE = 0.5
const MIN_SIZE = 8
const MAX_SIZE = 12

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)] }

/** A drawn line from a photo, with `line`: its place in the page's list of photo lines. */
export type PhotoRule = Rule & { line: number }

/**
 * One page's photo lines as drawn lines on the page as shown (`frame`, y going up), from the page's own
 * box `view`. A line turned on its side is no line to write on. The page has one writing size (its lines'
 * usual room); only a line with less room gets smaller writing.
 */
export function photoRules(lines: PhotoLine[], view: number[], frame: Matrix): PhotoRule[] {
  const [left, bottom, right, top] = view
  const w = right - left, h = top - bottom
  const fits = lines.map(l => Math.min(MAX_SIZE, Math.max(MIN_SIZE, ROOM_SHARE * l.room * h)))
  const size = lines.length ? median(fits) : MIN_SIZE
  return lines.flatMap((l, i) => {
    const [ax, ay] = apply(frame, left + l.x1 * w, bottom + (1 - l.y) * h)
    const [bx, by] = apply(frame, left + l.x2 * w, bottom + (1 - l.y) * h)
    if (Math.abs(ay - by) > 0.5) return []
    return [{ x1: Math.min(ax, bx), x2: Math.max(ax, bx), y: ay, size: Math.min(size, fits[i]), line: i }]
  })
}

/**
 * A box given as fractions of the unturned photo page (from the top left) as fractions of the page as shown;
 * null on a page turned on its side (like its lines).
 */
export function shownBox(b: Box, view: number[], frame: Matrix): Box | null {
  if (Math.abs(frame[1]) > Math.abs(frame[0])) return null
  const [left, bottom, right, top] = view
  const w = right - left, h = top - bottom
  const corner = (x: number, y: number) => apply(frame, left + x * w, bottom + (1 - y) * h)
  const [ax, ay] = corner(b.x, b.y), [bx, by] = corner(b.x + b.w, b.y + b.h)
  const [ox, oy] = corner(0, 1), [px, py] = corner(1, 0)
  const width = Math.abs(px - ox), height = Math.abs(py - oy)
  const minY = Math.min(oy, py)
  return { x: (Math.min(ax, bx) - Math.min(ox, px)) / width, y: 1 - (Math.max(ay, by) - minY) / height, w: Math.abs(bx - ax) / width, h: Math.abs(by - ay) / height }
}
