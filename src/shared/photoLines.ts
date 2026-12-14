// A page made from a photo has no words for pdf.js to read, so the blank
// lines found in the photo travel inside the PDF: a JSON note in the file's
// info under PHOTO_LINES_KEY, one list per page. readBlanks turns them into
// drawn lines (Rule) and reads them like any other blank line.
import { PDFDict, PDFHexString, PDFName, PDFString, type PDFDocument } from 'pdf-lib'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Rule } from './blankRules'
import { apply, type Matrix } from './matrix'

/** A line in a photo: x1..x2 across and y (its top edge) down, as page fractions; `room` is the clear space over it, as a share of the page height. */
export interface PhotoLine { x1: number; x2: number; y: number; room: number }

export const PHOTO_LINES_KEY = 'PdfHelperPhotoLines'

/** Each page's lines; null for a page that did not come from a photo. */
export type PhotoPages = (PhotoLine[] | null)[]

/** The note for every page's lines, kept in the PDF's info. */
export const encodePhotoLines = (pages: PhotoPages): string => JSON.stringify({ v: 1, pages })

const infoOf = (doc: PDFDocument) => doc.context.lookupMaybe(doc.context.trailerInfo.Info, PDFDict)

/** Keep every page's lines in the PDF's info (pdf-lib makes the info when it creates a PDF). */
export function writePhotoLines(doc: PDFDocument, pages: PhotoPages): void {
  infoOf(doc)?.set(PDFName.of(PHOTO_LINES_KEY), PDFHexString.fromText(encodePhotoLines(pages)))
}

const isLine = (l: unknown): l is PhotoLine =>
  !!l && typeof l === 'object' && ['x1', 'x2', 'y', 'room'].every(k => typeof (l as Record<string, unknown>)[k] === 'number')

/** Every page's lines from the note; nothing from anything else. */
export function decodePhotoLines(note: unknown): PhotoPages {
  if (typeof note !== 'string') return []
  try {
    const pages = (JSON.parse(note) as { pages?: unknown }).pages
    return Array.isArray(pages) ? pages.map(p => (Array.isArray(p) ? p.filter(isLine) : null)) : []
  } catch {
    return [] // Not our note.
  }
}

/** The lines a photo PDF carries, per page (read with pdf.js); empty for any other PDF. */
export async function readPhotoLines(pdf: PDFDocumentProxy): Promise<PhotoPages> {
  const { info } = await pdf.getMetadata()
  const custom = (info as { Custom?: Map<string, unknown> | Record<string, unknown> }).Custom
  const note = custom instanceof Map ? custom.get(PHOTO_LINES_KEY) : custom?.[PHOTO_LINES_KEY]
  return decodePhotoLines(note)
}

/** The same, read with pdf-lib (building the saved copy). */
export function readPhotoNote(doc: PDFDocument): PhotoPages {
  const note = infoOf(doc)?.lookupMaybe(PDFName.of(PHOTO_LINES_KEY), PDFString, PDFHexString)
  return decodePhotoLines(note?.decodeText())
}

/** Writing on a photo line is this share of the clear room over it, kept between the sizes printed forms use. */
const ROOM_SHARE = 0.5
const MIN_SIZE = 8
const MAX_SIZE = 12

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)] }

/**
 * One page's photo lines as drawn lines on the page as shown (`frame`, y going up), from the page's own
 * box `view`. A line turned on its side is no line to write on. The page has one writing size (its lines'
 * usual room); only a line with less room gets smaller writing.
 */
export function photoRules(lines: PhotoLine[], view: number[], frame: Matrix): Rule[] {
  const [left, bottom, right, top] = view
  const w = right - left, h = top - bottom
  const fits = lines.map(l => Math.min(MAX_SIZE, Math.max(MIN_SIZE, ROOM_SHARE * l.room * h)))
  const size = lines.length ? median(fits) : MIN_SIZE
  return lines.flatMap((l, i) => {
    const [ax, ay] = apply(frame, left + l.x1 * w, bottom + (1 - l.y) * h)
    const [bx, by] = apply(frame, left + l.x2 * w, bottom + (1 - l.y) * h)
    if (Math.abs(ay - by) > 0.5) return []
    return [{ x1: Math.min(ax, bx), x2: Math.max(ax, bx), y: ay, size: Math.min(size, fits[i]) }]
  })
}
