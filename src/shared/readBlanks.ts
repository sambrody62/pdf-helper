import type { PDFDocumentProxy } from 'pdfjs-dist'
import { blankFields, signLines, type SignLine } from './blankLines'
import { findLines } from './blankRules'
import { splitText } from './blankText'
import { apply, shownFrame, type Matrix } from './matrix'
import { pageText } from './pageText'
import { photoRules, readPhotoLines, type PhotoLine } from './photoLines'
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

/** A page made from a photo: the lines found in the photo, read as drawn lines with no words. */
function photoBlanks(source: number, lines: PhotoLine[], width: number, height: number): Lines {
  const scan = { source, words: [], runs: [], rules: photoRules(lines, width, height), covered: [], width, height }
  return { fields: blankFields(scan), signs: signLines(scan) }
}

async function pageBlanks(pdf: PDFDocumentProxy, source: number, photo: PhotoLine[] | undefined): Promise<Lines> {
  const page = await pdf.getPage(source + 1)
  const { width, height, transform } = page.getViewport({ scale: 1 })
  const frame = shownFrame(transform, height)
  const text = await pageText(pdf, source)
  const { words, runs } = splitText(text.items, text.styles, frame)
  // A page with no words is a scan or a photo: only a photo's own lines are blanks; skip reading its drawing.
  if (words.length === 0 && runs.length === 0) return photoBlanks(source, photo ?? [], width, height)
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
