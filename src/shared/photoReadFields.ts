// A photo page's blanks once the AI read the picture (photoRead.ts): each line takes its printed label
// and section, her signature line becomes a place to sign, the date she signs reads as today's date (in
// parts when it is split up), someone else's line is marked theirs, and boxes to tick it saw are added.
import { blankName, type SignLine } from './blankLines'
import { readLabel } from './detailKinds'
import type { BoxRead, LineRead, PageRead } from './photoRead'
import type { Box, FormField } from './types'

/** One photo page as read from the PDF, before any reading is put on it. */
export interface PhotoPageScan {
  source: number
  /** The page's blanks from its photo lines, in reading order (all `photo`). */
  fields: FormField[]
  /** For each blank, its place in the page's list of photo lines (the line the AI's reading goes with). */
  lines: number[]
  /** A box on the unturned page where the page shows it; null on a page turned on its side. */
  shown: (b: Box) => Box | null
  /** The reading the PDF already carries, if any. */
  saved: PageRead | null
}

export interface PhotoPageBlanks { fields: FormField[]; signs: SignLine[] }

/** Box numbers for boxes to tick start here, past any page's line numbers. */
const BOX_NUMBER = 901

/** Dates in parts sit on one row: their tops within a box's height of each other. */
const sameRow = (a: Box, b: Box) => Math.abs(a.y - b.y) < Math.max(a.h, b.h)

const isField = (x: FormField | SignLine): x is FormField => 'type' in x

const lineNumber = (name: string) => /^blank:p\d+:(\d+)@/.exec(name)?.[1] ?? '0'

/** A date she signs that the label alone doesn't make today's ("DATED"): say so, so Use today offers it. */
const todayLabel = (label: string) => (readLabel(label).kind === 'today' ? label : 'Date signed')

function readLine(f: FormField, r: LineRead): FormField | SignLine {
  const theirs = r.whose === 'other'
  const label = r.label || f.label
  if (r.kind === 'signature' && !theirs) return { name: `sign:p${f.source}:${lineNumber(f.name)}`, label, source: f.source, box: f.box }
  const field: FormField = { ...f, label: r.kind === 'date' && !theirs ? todayLabel(label) : label }
  if (r.section) field.section = r.section
  if (theirs) field.theirs = true
  if (r.kind === 'checkbox') field.type = 'checkbox'
  return field
}

/** Her date lines side by side with one label ("Date ___ / ___ / ___") are one date in parts. */
function numberParts(fields: FormField[], dates: Set<FormField>) {
  let run: FormField[] = []
  const close = () => {
    if (run.length > 1) run.forEach((f, i) => { f.label = `${f.label} (part ${i + 1})` })
    run = []
  }
  for (const f of fields) {
    const prev = run[run.length - 1]
    if (prev && !(dates.has(f) && f.label === prev.label && sameRow(f.box, prev.box))) close()
    if (dates.has(f)) run.push(f)
  }
  close()
}

function boxField(b: BoxRead, i: number, scan: PhotoPageScan): FormField[] {
  const box = scan.shown(b)
  if (!box) return []
  const field: FormField = {
    name: blankName(scan.source, BOX_NUMBER + i, box), type: 'checkbox', source: scan.source, box,
    label: b.label || `Box ${i + 1} on page ${scan.source + 1}`, photo: true, read: true,
  }
  if (b.whose === 'other') field.theirs = true
  return [field]
}

/** The page's blanks and places to sign with `read` on them; unread, they stay plain photo blanks. */
export function readPhotoPage(scan: PhotoPageScan, read: PageRead | null): PhotoPageBlanks {
  if (!read) return { fields: scan.fields, signs: [] }
  const fields: FormField[] = []
  const signs: SignLine[] = []
  const dates = new Set<FormField>()
  scan.fields.forEach((f, i) => {
    const r = read.lines[scan.lines[i]]
    const out = r ? readLine(f, r) : f
    if (!isField(out)) return void signs.push(out)
    const field = { ...out, read: true as const }
    if (r?.kind === 'date' && r.whose === 'hers') dates.add(field)
    fields.push(field)
  })
  numberParts(fields, dates)
  return { fields: [...fields, ...read.boxes.flatMap((b, i) => boxField(b, i, scan))], signs }
}
