import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { boxLabel, choiceLabels, textBits, type TextBit } from '../../shared/fieldLabels'
import { pageText } from '../../shared/pageText'
import { readBlanks } from '../../shared/readBlanks'
import type { FieldChoice } from '../../shared/types'

export type { TextBit } from '../../shared/fieldLabels'

/**
 * A form box as the AI sees it: name, kind, choices and the words near it.
 * A choice's `label` is what the AI reads and picks; its `value` is what is saved.
 * A checkbox group (one name, different on-values) is sent as a 'radio'.
 */
export interface AiField {
  name: string
  type: 'text' | 'checkbox' | 'radio' | 'choice'
  /** 1-based page number as the pages are shown now. */
  page: number
  label?: string
  options?: FieldChoice[]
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

/** One usable widget with its page. */
interface Placed { a: RawAnnot; type: AiField['type']; page: PageInfo }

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
  const words = choiceLabels(buttons.map(p => ({ value: onValue(p), rect: p.a.rect, texts: p.page.texts })))
  return buttons.map((p, i) => ({ value: onValue(p), label: words[i] }))
}

function toAiField(ps: Placed[], fallback: string): AiField {
  const { a, page } = ps[0]
  const group = ps[0].type === 'checkbox' && new Set(ps.map(onValue)).size > 1
  const type = group ? 'radio' : ps[0].type
  const f: AiField = { name: a.fieldName!, type, page: page.page }
  f.label = boxLabel(a, type === 'checkbox', page.texts) ?? fallback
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
  for (const page of pages) {
    for (const a of page.annots) {
      if (a.subtype !== 'Widget' || !a.fieldName || a.readOnly || a.hidden) continue
      const type = kindOf(a)
      if (!type) continue
      byName.set(a.fieldName, [...(byName.get(a.fieldName) ?? []), { a, type, page }])
    }
  }
  const perPage = new Map<number, number>()
  return [...byName.values()].map(ps => {
    const n = (perPage.get(ps[0].page.page) ?? 0) + 1
    perPage.set(ps[0].page.page, n)
    return toAiField(ps, `Box ${n} on page ${ps[0].page.page}`)
  })
}

/** Browser glue: read the boxes and nearby words from the given pages, in the order shown, then the blank lines. */
export async function readAiFields(pdf: PDFDocumentProxy, sources: number[]): Promise<AiField[]> {
  const pages: PageInfo[] = []
  for (const [i, source] of sources.entries()) {
    const page = await pdf.getPage(source + 1)
    const annots = (await page.getAnnotations({ intent: 'display' })) as RawAnnot[]
    if (!annots.some(a => a.subtype === 'Widget')) continue
    pages.push({ page: i + 1, annots, texts: textBits((await pageText(pdf, source)).items) })
  }
  // Blank lines that can't be read don't stop the real boxes being filled.
  const blanks = await readBlanks(pdf).catch(() => [])
  const lines = sources.flatMap((source, i) => blanks
    .filter(b => b.source === source)
    .map((b): AiField => ({ name: b.name, type: 'text', page: i + 1, label: b.label })))
  return [...toAiFields(pages), ...lines]
}
