import type { PDFDocumentProxy } from 'pdfjs-dist'
import { blankFields, signLines, underlines, type SignLine } from './blankLines'
import { findLines } from './blankRules'
import { splitText, type Piece } from './blankText'
import { apply, shownFrame, type Matrix } from './matrix'
import { pageText } from './pageText'
import { photoRules, readPhotoInfo, shownBox, type PhotoLine } from './photoLines'
import type { PageRead } from './photoRead'
import { readPhotoPage, type PhotoPageScan } from './photoReadFields'

/** The page's size as shown: its box through `frame`. */
function shownSize([x1, y1, x2, y2]: number[], frame: Matrix): [number, number] {
  const [ax, ay] = apply(frame, x1, y1), [bx, by] = apply(frame, x2, y2)
  return [Math.abs(bx - ax), Math.abs(by - ay)]
}
import type { FormField } from './types'

interface Annot { subtype?: string; rect?: number[]; hidden?: boolean }

const NO_DRAWING = { fnArray: [], argsArray: [] }
interface Lines { fields: FormField[]; signs: SignLine[] }
/** One page's blanks; a photo page keeps what is needed to put the AI's reading on them. */
type PageLines = Lines | { photo: PhotoPageScan }
/** The AI's readings from this visit, by page index in the original PDF (OpenDoc.photoRead). */
export type PhotoReadings = Record<number, PageRead> | undefined

const cache = new WeakMap<PDFDocumentProxy, { pages: Promise<PageLines[]>; fields: Promise<FormField[]>; signs: Promise<SignLine[]> }>()

/** Annotations that put nothing on the page where they sit. */
const NOT_WRITTEN = new Set(['Link', 'Popup', 'FileAttachment'])

/** Rectangles of real form boxes and of notes, stamps and drawings already on the page. */
function coveredRects(annots: Annot[], frame: Matrix): number[][] {
  return annots.filter(a => !NOT_WRITTEN.has(a.subtype ?? '') && !a.hidden && a.rect).map(({ rect }) => {
    const [x1, y1] = apply(frame, rect![0], rect![1])
    const [x2, y2] = apply(frame, rect![2], rect![3])
    return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]
  })
}

/** The blank whose box sits on this rule: same ends, and its bottom where the rule lifts writing to. */
function ruleOf(f: FormField, rules: { x1: number; x2: number; y: number; line: number }[], width: number, height: number): number {
  const x1 = f.box.x * width, x2 = (f.box.x + f.box.w) * width, bottom = (1 - f.box.y - f.box.h) * height
  const gap = (r: (typeof rules)[number]) => Math.abs(r.x1 - x1) + Math.abs(r.x2 - x2) + Math.abs(r.y - bottom)
  return rules.reduce((best, r) => (gap(r) < gap(best) ? r : best)).line
}

/**
 * A page made from a photo: its own lines are its blanks, whatever words are on it now. Words there are
 * her answers written on a saved copy; a line they sit on is filled. Labels come only from the AI's reading.
 */
function photoBlanks(source: number, lines: PhotoLine[], saved: PageRead | null, view: number[], frame: Matrix, words: Piece[]): PhotoPageScan {
  const [width, height] = shownSize(view, frame)
  const rules = photoRules(lines, view, frame).filter(r => !words.some(w => underlines(r, w)))
  const scan = { source, words: [], runs: [], rules, covered: [], width, height }
  const fields = blankFields(scan).map(f => ({ ...f, photo: true as const }))
  return { source, fields, lines: fields.map(f => ruleOf(f, rules, width, height)), shown: b => shownBox(b, view, frame), saved }
}

async function pageBlanks(pdf: PDFDocumentProxy, source: number, photo: PhotoLine[] | null | undefined, saved: PageRead | null): Promise<PageLines> {
  const page = await pdf.getPage(source + 1)
  const { width, height, transform } = page.getViewport({ scale: 1 })
  const frame = shownFrame(transform, height)
  const text = await pageText(pdf, source)
  const { words, runs } = splitText(text.items, text.styles, frame)
  if (photo) return { photo: photoBlanks(source, photo, saved, page.view, frame, [...words, ...runs]) }
  // A page with no words (a scan) has no labelled blanks; skip reading its drawing.
  if (words.length === 0 && runs.length === 0) return { fields: [], signs: [] }
  const covered = coveredRects((await page.getAnnotations()) as Annot[], frame)
  // A page whose drawing pdf.js can't read still has its typed blanks.
  const drawing = await page.getOperatorList().catch(() => NO_DRAWING)
  const scan = { source, words, runs, ...findLines(drawing, frame), covered, width, height }
  return { fields: blankFields(scan), signs: signLines(scan) }
}

async function readAll(pdf: PDFDocumentProxy): Promise<PageLines[]> {
  const note = await readPhotoInfo(pdf)
  const pages: PageLines[] = []
  for (let source = 0; source < pdf.numPages; source++) pages.push(await pageBlanks(pdf, source, note.pages[source], note.read[source] ?? null))
  return pages
}

/** Every page's blanks and places to sign, with this visit's readings (else the file's own) on photo pages. */
function withReadings(pages: PageLines[], readings: PhotoReadings): Lines {
  const all: Lines = { fields: [], signs: [] }
  for (const p of pages) {
    const lines = 'photo' in p ? readPhotoPage(p.photo, readings?.[p.photo.source] ?? p.photo.saved) : p
    all.fields.push(...lines.fields)
    all.signs.push(...lines.signs)
  }
  return all
}

function readLines(pdf: PDFDocumentProxy) {
  let p = cache.get(pdf)
  if (!p) {
    const pages = readAll(pdf)
    const plain = pages.then(all => withReadings(all, undefined))
    cache.set(pdf, (p = { pages, fields: plain.then(l => l.fields), signs: plain.then(l => l.signs) }))
  }
  return p
}

/** Blank lines to write on, on every page, as text boxes. Read once per PDF; `readings` (this visit's) go on photo pages. */
export const readBlanks = (pdf: PDFDocumentProxy, readings?: PhotoReadings): Promise<FormField[]> =>
  readings ? readLines(pdf).pages.then(all => withReadings(all, readings).fields) : readLines(pdf).fields

/** Lines to sign on, on every page. Read with the blanks. */
export const readSignLines = (pdf: PDFDocumentProxy, readings?: PhotoReadings): Promise<SignLine[]> =>
  readings ? readLines(pdf).pages.then(all => withReadings(all, readings).signs) : readLines(pdf).signs
