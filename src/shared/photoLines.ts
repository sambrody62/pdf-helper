// A page made from a photo has no words for pdf.js to read, so the blank
// lines found in the photo travel inside the PDF: a JSON note in the file's
// info under PHOTO_LINES_KEY, one list per page. readBlanks turns them into
// drawn lines (Rule) and reads them like any other blank line.
import { PDFDict, PDFHexString, PDFName, type PDFDocument } from 'pdf-lib'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Rule } from './blankRules'

/** A line in a photo: x1..x2 across and y (its top edge) down, as page fractions; `room` is the clear space over it, as a share of the page height. */
export interface PhotoLine { x1: number; x2: number; y: number; room: number }

export const PHOTO_LINES_KEY = 'PdfHelperPhotoLines'

/** The note for every page's lines, kept in the PDF's info. */
export const encodePhotoLines = (pages: PhotoLine[][]): string => JSON.stringify({ v: 1, pages })

/** Keep every page's lines in the PDF's info (pdf-lib makes the info when it creates a PDF). */
export function writePhotoLines(doc: PDFDocument, pages: PhotoLine[][]): void {
  const info = doc.context.lookup(doc.context.trailerInfo.Info, PDFDict)
  info.set(PDFName.of(PHOTO_LINES_KEY), PDFHexString.fromText(encodePhotoLines(pages)))
}

const isLine = (l: unknown): l is PhotoLine =>
  !!l && typeof l === 'object' && ['x1', 'x2', 'y', 'room'].every(k => typeof (l as Record<string, unknown>)[k] === 'number')

/** Every page's lines from the note; nothing from anything else. */
export function decodePhotoLines(note: unknown): PhotoLine[][] {
  if (typeof note !== 'string') return []
  try {
    const pages = (JSON.parse(note) as { pages?: unknown }).pages
    return Array.isArray(pages) ? pages.map(p => (Array.isArray(p) ? p.filter(isLine) : [])) : []
  } catch {
    return [] // Not our note.
  }
}

/** The lines a photo PDF carries, per page; empty for any other PDF. */
export async function readPhotoLines(pdf: PDFDocumentProxy): Promise<PhotoLine[][]> {
  const { info } = await pdf.getMetadata()
  const custom = (info as { Custom?: Map<string, unknown> | Record<string, unknown> }).Custom
  const note = custom instanceof Map ? custom.get(PHOTO_LINES_KEY) : custom?.[PHOTO_LINES_KEY]
  return decodePhotoLines(note)
}

/** Writing on a photo line is this share of the clear room over it, kept between the sizes printed forms use. */
const ROOM_SHARE = 0.6
const MIN_SIZE = 8
const MAX_SIZE = 14

/** One page's photo lines as drawn lines in page units (y going up), each sized to the room over it. */
export function photoRules(lines: PhotoLine[], width: number, height: number): Rule[] {
  return lines.map(l => ({
    x1: l.x1 * width,
    x2: l.x2 * width,
    y: (1 - l.y) * height,
    size: Math.min(MAX_SIZE, Math.max(MIN_SIZE, ROOM_SHARE * l.room * height)),
  }))
}
