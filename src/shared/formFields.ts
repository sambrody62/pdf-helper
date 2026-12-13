import type { PDFDocumentProxy } from 'pdfjs-dist'
import { boxInfo, choiceLabels, textBits, type BoxInfo, type TextBit } from './fieldLabels'
import { linkNeighbours } from './fieldNeighbours'
import { pageHeadings, sectionOf, type Heading } from './fieldSections'
import { pageText } from './pageText'
import type { Box, FieldValues, FormField } from './types'

/** The parts of a pdf.js widget annotation we use. */
interface Widget {
  subtype?: string
  fieldName?: string
  fieldType?: string
  fieldValue?: unknown
  rect: number[]
  hidden?: boolean
  multiLine?: boolean
  comb?: boolean
  maxLen?: number
  checkBox?: boolean
  radioButton?: boolean
  pushButton?: boolean
  exportValue?: string
  buttonValue?: string
  alternativeText?: string
  options?: { exportValue: string; displayValue: string }[]
}

interface Viewport {
  width: number
  height: number
  convertToViewportPoint(x: number, y: number): number[]
}

/** A usable widget with the page it sits on: its words, every box on it and its headings. */
interface Placed {
  w: Widget
  type: FormField['type']
  source: number
  vp: Viewport
  texts: TextBit[]
  rects: number[][]
  headings: Heading[]
}

export interface FormData {
  fields: FormField[]
  /** Values already saved in the PDF, by field name. */
  values: FieldValues
}

function fieldType(w: Widget): FormField['type'] | null {
  if (w.fieldType === 'Tx') return 'text'
  if (w.fieldType === 'Ch') return 'choice'
  if (w.fieldType !== 'Btn' || w.pushButton) return null
  if (w.radioButton) return 'radio'
  return w.checkBox ? 'checkbox' : null
}

function toBox(rect: number[], vp: Viewport): Box {
  const [x1, y1] = vp.convertToViewportPoint(rect[0], rect[1])
  const [x2, y2] = vp.convertToViewportPoint(rect[2], rect[3])
  return {
    x: Math.min(x1, x2) / vp.width,
    y: Math.min(y1, y2) / vp.height,
    w: Math.abs(x2 - x1) / vp.width,
    h: Math.abs(y2 - y1) / vp.height,
  }
}

/** The value a button sets: a radio's button value, a checkbox's on-value. */
const onValue = (p: Placed) => (p.type === 'radio' ? p.w.buttonValue : p.w.exportValue) ?? ''

/** Several checkboxes with one name and different on-values work like radio buttons. */
const isGroup = (ps: Placed[]) => ps[0].type === 'checkbox' && new Set(ps.map(onValue)).size > 1

function toField(p: Placed, info: BoxInfo & { label: string }): FormField {
  const { w, type, source, vp } = p
  const field: FormField = { name: w.fieldName!, type, source, box: toBox(w.rect, vp), label: info.label }
  const section = sectionOf(w.rect, p.headings)
  if (section) field.section = section
  if (info.row) field.row = info.row
  if (type === 'text' && w.multiLine) field.multiline = true
  if (type === 'text' && w.comb && w.maxLen) field.comb = w.maxLen
  if (type === 'text' && w.maxLen) field.maxLength = w.maxLen
  if (type === 'choice') {
    field.options = (w.options ?? []).map(o => ({ value: o.exportValue, label: o.displayValue || o.exportValue }))
  }
  return field
}

function first(v: unknown): unknown {
  return Array.isArray(v) ? v[0] : v
}

/** pdf.js shows a button group's answer only on the widget that is on; the rest read "Off". */
function rawValue(ps: Placed[]): unknown {
  const values = ps.map(p => first(p.w.fieldValue))
  return values.find(v => typeof v === 'string' && v !== 'Off') ?? values[0]
}

function valueOf(ps: Placed[], group: boolean): string | boolean | undefined {
  const { type } = ps[0]
  const v = rawValue(ps)
  const on = typeof v === 'string' && v !== 'Off'
  if (type === 'checkbox') return group ? (on ? v : undefined) : on
  if (type === 'radio') return on ? v : undefined
  return typeof v === 'string' ? v : type === 'text' ? '' : undefined
}

/** One field per widget, all sharing the group's label; buttons get their own words. */
function groupFields(ps: Placed[], fallback: string): FormField[] {
  const group = isGroup(ps)
  const { w, type, texts, rects } = ps[0]
  const found = boxInfo(w, type === 'checkbox' && !group, texts, rects, type === 'radio' || group)
  const info = { ...found, label: found.label ?? fallback }
  if (type !== 'radio' && !group) return ps.map(p => toField(p, info))
  const words = choiceLabels(ps.map(p => ({ value: onValue(p), rect: p.w.rect, texts: p.texts, rects: p.rects })))
  return ps.map((p, i) => ({ ...toField(p, info), exportValue: onValue(p), exportLabel: words[i] }))
}

/** Every usable widget in the PDF, grouped by field name in the order first seen. */
async function readGroups(pdf: PDFDocumentProxy): Promise<Map<string, Placed[]>> {
  const groups = new Map<string, Placed[]>()
  for (let source = 0; source < pdf.numPages; source++) {
    const page = await pdf.getPage(source + 1)
    const vp = page.getViewport({ scale: 1 }) as Viewport
    const shown = ((await page.getAnnotations()) as Widget[]).filter(w => w.subtype === 'Widget' && !w.hidden)
    const widgets = shown.filter(w => w.fieldName && fieldType(w))
    if (widgets.length === 0) continue
    const { items, styles } = await pageText(pdf, source)
    const texts = textBits(items, styles)
    const rects = shown.map(w => w.rect)
    const headings = pageHeadings(texts, rects)
    for (const w of widgets) {
      const list = groups.get(w.fieldName!) ?? []
      list.push({ w, type: fieldType(w)!, source, vp, texts, rects, headings })
      groups.set(w.fieldName!, list)
    }
  }
  return groups
}

/** Real form boxes, their plain-word labels and their saved values, read with pdf.js. */
export async function readFormData(pdf: PDFDocumentProxy): Promise<FormData> {
  const fields: FormField[] = []
  const values: FieldValues = {}
  const perPage = new Map<number, number>()
  for (const [name, ps] of await readGroups(pdf)) {
    const source = ps[0].source
    const n = (perPage.get(source) ?? 0) + 1
    perPage.set(source, n)
    fields.push(...groupFields(ps, `Box ${n} on page ${source + 1}`))
    const value = valueOf(ps, isGroup(ps))
    if (value !== undefined) values[name] = value
  }
  linkNeighbours(fields.map(f => ({ field: f, page: f.source, rect: [f.box.x, f.box.y, f.box.x + f.box.w, f.box.y + f.box.h] })))
  return { fields, values }
}

/** Real form boxes in the PDF, with boxes as page fractions. */
export async function readFormFields(pdf: PDFDocumentProxy): Promise<FormField[]> {
  return (await readFormData(pdf)).fields
}
