import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { boxInfo, choiceLabels, textBits, type TextBit } from '../../shared/fieldLabels'
import { pageHeadings, sectionOf, type Heading } from '../../shared/fieldSections'
import { linkNeighbours } from '../../shared/fieldNeighbours'
import { pageText } from '../../shared/pageText'
import { bounds } from '../../shared/textLines'
import { readBlanks, type PhotoReadings } from '../../shared/readBlanks'
import type { FieldChoice, FormField } from '../../shared/types'

export type { TextBit } from '../../shared/fieldLabels'

/**
 * A form box as the AI sees it: name, kind, choices, its words, section and table row.
 * A choice's `label` is what the AI reads and picks; its `value` is what is saved.
 * A checkbox group (one name, different on-values) is sent as a 'radio'.
 * A read-only box (one the form works out, like a total) is context only, never answered.
 */
export interface AiField {
  name: string
  type: 'text' | 'checkbox' | 'radio' | 'choice'
  /** 1-based page number as the pages are shown now. */
  page: number
  label?: string
  section?: string
  row?: string
  readOnly?: boolean
  options?: FieldChoice[]
  /** A line found in a photo the AI hasn't read: Fill leaves it to her (no words around it are known). */
  photo?: true
}

/** The parts of a pdf.js annotation we use. */
export interface RawAnnot {
  subtype?: string
  fieldName?: string
  fieldType?: string
  rect?: number[]
  checkBox?: boolean
  radioButton?: boolean
  pushButton?: boolean
  readOnly?: boolean
  hidden?: boolean
  buttonValue?: string
  /** A checkbox's on-value. */
  exportValue?: string
  alternativeText?: string
  options?: { exportValue?: string; displayValue?: string }[]
}

/** `page` is the 1-based page number as the pages are shown now. */
export interface PageInfo { page: number; annots: RawAnnot[]; texts: TextBit[] }

/** A page with every box on it and its headings, worked out once. */
interface PageScene { info: PageInfo; rects: number[][]; headings: Heading[] }

/** One usable widget with its page. */
interface Placed { a: RawAnnot; type: AiField['type']; page: PageScene }

function sceneOf(info: PageInfo): PageScene {
  const rects = info.annots.filter(a => a.subtype === 'Widget' && !a.hidden && a.rect).map(a => a.rect!)
  return { info, rects, headings: pageHeadings(info.texts, rects) }
}

function kindOf(a: RawAnnot): AiField['type'] | null {
  if (a.fieldType === 'Tx') return 'text'
  if (a.fieldType === 'Ch') return 'choice'
  if (a.fieldType !== 'Btn' || a.pushButton) return null
  if (a.radioButton) return 'radio'
  return a.checkBox ? 'checkbox' : null
}

const onValue = (p: Placed) => (p.type === 'radio' ? p.a.buttonValue : p.a.exportValue) ?? ''

/** Each button's value once, named by the words beside it. */
function buttonChoices(ps: Placed[]): FieldChoice[] {
  const seen = new Set<string>()
  const buttons = ps.filter(p => onValue(p) && !seen.has(onValue(p)) && seen.add(onValue(p)))
  const words = choiceLabels(buttons.map(p => ({ value: onValue(p), rect: p.a.rect, texts: p.page.info.texts, rects: p.page.rects })))
  return buttons.map((p, i) => ({ value: onValue(p), label: words[i] }))
}

function toAiField(ps: Placed[], fallback: string): AiField {
  const { a, page } = ps[0]
  const group = ps[0].type === 'checkbox' && new Set(ps.map(onValue)).size > 1
  const type = group ? 'radio' : ps[0].type
  const f: AiField = { name: a.fieldName!, type, page: page.info.page }
  const info = boxInfo(a, type === 'checkbox', page.info.texts, page.rects, type === 'radio')
  f.label = info.label ?? fallback
  const section = a.rect && sectionOf(a.rect, page.headings)
  if (section) f.section = section
  if (info.row) f.row = info.row
  if (a.readOnly) f.readOnly = true
  if (type === 'choice') {
    f.options = (a.options ?? [])
      .map(o => ({ value: o.exportValue ?? o.displayValue ?? '', label: o.displayValue || o.exportValue || '' }))
      .filter(o => o.label)
  }
  if (type === 'radio') f.options = buttonChoices(ps)
  return f
}

/** Turn every page's widgets into one AiField per form box name. */
export function toAiFields(pages: PageInfo[]): AiField[] {
  const byName = new Map<string, Placed[]>()
  for (const page of pages.map(sceneOf)) {
    for (const a of page.info.annots) {
      if (a.subtype !== 'Widget' || !a.fieldName || a.hidden) continue
      const type = kindOf(a)
      if (!type) continue
      byName.set(a.fieldName, [...(byName.get(a.fieldName) ?? []), { a, type, page }])
    }
  }
  const perPage = new Map<number, number>()
  const groups = [...byName.values()]
  const fields = groups.map(ps => {
    const page = ps[0].page.info.page
    const n = (perPage.get(page) ?? 0) + 1
    perPage.set(page, n)
    return toAiField(ps, `Box ${n} on page ${page}`)
  })
  linkNeighbours(fields.flatMap((field, i) => {
    const { a, page } = groups[i][0]
    return a.rect ? [{ field, page: page.info.page, rect: bounds(a.rect) }] : []
  }))
  return fields
}

/** A blank line (or a box to tick from a photo) as the AI sees it: someone else's from a photo is read-only. */
function blankField(b: FormField, page: number): AiField {
  return {
    name: b.name, type: b.type, page, label: b.label,
    ...(b.section ? { section: b.section } : {}), ...(b.theirs ? { readOnly: true } : {}),
    ...(b.photo && !b.read ? { photo: true as const } : {}),
  }
}

/**
 * Browser glue: read the boxes and nearby words from the given pages, in the order shown, then the blank lines.
 * `readings`: the AI's readings of photo pages from this visit (OpenDoc.photoRead).
 */
export async function readAiFields(pdf: PDFDocumentProxy, sources: number[], readings?: PhotoReadings): Promise<AiField[]> {
  const pages: PageInfo[] = []
  for (const [i, source] of sources.entries()) {
    const page = await pdf.getPage(source + 1)
    const annots = (await page.getAnnotations({ intent: 'display' })) as RawAnnot[]
    if (!annots.some(a => a.subtype === 'Widget')) continue
    const { items, styles } = await pageText(pdf, source)
    pages.push({ page: i + 1, annots, texts: textBits(items, styles) })
  }
  // Blank lines that can't be read don't stop the real boxes being filled.
  const blanks = await readBlanks(pdf, readings).catch(() => [])
  const lines = sources.flatMap((source, i) => blanks.filter(b => b.source === source).map(b => blankField(b, i + 1)))
  return [...toAiFields(pages), ...lines]
}
