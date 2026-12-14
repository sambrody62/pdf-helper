import type { PDFDocumentProxy } from 'pdfjs-dist'
import { blankFields, signLines, underlines, type SignLine } from './blankLines'
import { findLines } from './blankRules'
import { splitText, type Piece } from './blankText'
import { apply, shownFrame, type Matrix } from './matrix'
import { pageText } from './pageText'
import { photoRules, readPhotoLines, type PhotoLine } from './photoLines'

/** The page's size as shown: its box through `frame`. */
function shownSize([x1, y1, x2, y2]: number[], frame: Matrix): [number, number] {
  const [ax, ay] = apply(frame, x1, y1), [bx, by] = apply(frame, x2, y2)
  return [Math.abs(bx - ax), Math.abs(by - ay)]
}
import type { FormField } from './types'

interface Annot { subtype?: string; rect?: number[]; hidden?: boolean }

const NO_DRAWING = { fnArray: [], argsArray: [] }
interface Lines { fields: FormField[]; signs: SignLine[] }

const cache = new WeakMap<PDFDocumentProxy, { fields: Promise<FormField[]>; signs: Promise<SignLine[]> }>()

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

/**
 * A page made from a photo: its own lines are its blanks, whatever words are on it now. Words there are
 * her answers written on a saved copy; a line they sit on is filled. Photo blanks get no labels from words.
 */
function photoBlanks(source: number, lines: PhotoLine[], view: number[], frame: Matrix, words: Piece[]): Lines {
  const [width, height] = shownSize(view, frame)
  const rules = photoRules(lines, view, frame).filter(r => !words.some(w => underlines(r, w)))
  const scan = { source, words: [], runs: [], rules, covered: [], width, height }
  return { fields: blankFields(scan).map(f => ({ ...f, photo: true as const })), signs: signLines(scan) }
}

async function pageBlanks(pdf: PDFDocumentProxy, source: number, photo: PhotoLine[] | null | undefined): Promise<Lines> {
  const page = await pdf.getPage(source + 1)
  const { width, height, transform } = page.getViewport({ scale: 1 })
  const frame = shownFrame(transform, height)
  const text = await pageText(pdf, source)
  const { words, runs } = splitText(text.items, text.styles, frame)
  if (photo) return photoBlanks(source, photo, page.view, frame, [...words, ...runs])
  // A page with no words (a scan) has no labelled blanks; skip reading its drawing.
  if (words.length === 0 && runs.length === 0) return { fields: [], signs: [] }
  const covered = coveredRects((await page.getAnnotations()) as Annot[], frame)
  // A page whose drawing pdf.js can't read still has its typed blanks.
  const drawing = await page.getOperatorList().catch(() => NO_DRAWING)
  const scan = { source, words, runs, ...findLines(drawing, frame), covered, width, height }
  return { fields: blankFields(scan), signs: signLines(scan) }
}

async function readAll(pdf: PDFDocumentProxy): Promise<Lines> {
  const all: Lines = { fields: [], signs: [] }
  const photo = await readPhotoLines(pdf)
  for (let source = 0; source < pdf.numPages; source++) {
    const page = await pageBlanks(pdf, source, photo[source])
    all.fields.push(...page.fields)
    all.signs.push(...page.signs)
  }
  return all
}

function readLines(pdf: PDFDocumentProxy) {
  let p = cache.get(pdf)
  if (!p) {
    const all = readAll(pdf)
    cache.set(pdf, (p = { fields: all.then(l => l.fields), signs: all.then(l => l.signs) }))
  }
  return p
}

/** Blank lines to write on, on every page, as text boxes. Read once per PDF. */
export const readBlanks = (pdf: PDFDocumentProxy): Promise<FormField[]> => readLines(pdf).fields

/** Lines to sign on, on every page. Read with the blanks, once per PDF. */
export const readSignLines = (pdf: PDFDocumentProxy): Promise<SignLine[]> => readLines(pdf).signs
