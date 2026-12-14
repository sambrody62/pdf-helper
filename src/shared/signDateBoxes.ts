import { asksToSign } from './blankLabels'
import type { SignLine } from './blankLines'
import { dateOffers, type DateOffer } from './dateBox'
import { hasValue } from './docReducer'
import { isOtherSection, readLabel } from './detailKinds'
import type { AskedBox, Box, FormField, OpenDoc } from './types'

/** How far above or below the line a signature may sit and still be on it, as a share of the page. */
const REACH = 0.04

/** Two boxes that share some width and sit within reach of each other up and down. */
const near = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h + REACH && a.y + a.h > b.y - REACH

/** A place to sign: a form box whose words ask for a signature, or a line to sign on. */
export interface SignBox {
  name: string
  label: string
  /** Page index in the ORIGINAL PDF. */
  source: number
  box: Box
  /** The part of the form it sits in, when known. */
  section?: string
  /** A photo line the AI read as someone else's (staff, the other party, a lawyer). */
  theirs?: true
}

/** Everyone's places to sign: form boxes whose words ask for a signature, then lines found on the paper. */
function allSigns(fields: FormField[], lines: SignLine[]): SignBox[] {
  const boxes: SignBox[] = fields.filter(f => f.type === 'text' && asksToSign(f.label))
    .map(({ name, label, source, box, section, theirs }) => ({ name, label, source, box, ...(section ? { section } : {}), ...(theirs ? { theirs } : {}) }))
  // A line found just under a form's signature box is that same place, found twice.
  const found = lines.filter(l => !boxes.some(b => b.source === l.source && near(b.box, l.box)))
  return [...boxes, ...found.map(l => ({ ...l, ...sectionAt(l, fields) }))]
}

/** A line takes the section of the nearest box above it on its page (a proof of service, an employer's part). */
function sectionAt(line: SignLine, fields: FormField[]): { section?: string } {
  const above = fields.filter(f => f.source === line.source && f.box.y <= line.box.y + line.box.h)
    .sort((a, b) => b.box.y - a.box.y)[0]
  return above?.section ? { section: above.section } : {}
}

/** Her signature: not a lawyer's or an employer's, and not in a part of the form someone else fills (a proof of service). */
const hers = (s: SignBox) => !s.theirs && !readLabel(s.label).other && !isOtherSection(s.section)

/** The places to sign, in the form's order: form boxes first, then the lines found on the paper. */
export function signBoxes(fields: FormField[], lines: SignLine[]): SignBox[] {
  return allSigns(fields, lines).filter(hers)
}

/** How far apart two places are; across the page counts half as much as up and down. */
const gap = (a: Box, b: Box) =>
  Math.hypot((a.x + a.w / 2 - b.x - b.w / 2) / 2, a.y + a.h / 2 - b.y - b.h / 2)

/**
 * The date boxes still empty that go with her signature: the place to sign nearest the date is hers, or the form
 * has no place to sign at all. A date beside a lawyer's signature, or in someone else's part of the form, is not hers.
 */
export function herDates(fields: FormField[], lines: SignLine[], isEmpty: (f: FormField) => boolean): DateOffer[] {
  const all = allSigns(fields, lines)
  return dateOffers(fields, isEmpty).filter(({ field }) => {
    if (field.theirs || isOtherSection(field.section)) return false
    if (!all.length) return true
    const nearest = all.filter(s => s.source === field.source).sort((a, b) => gap(a.box, field.box) - gap(b.box, field.box))[0]
    return !!nearest && hers(nearest)
  })
}

/** The place is on a page still in the document (she may have deleted some). */
export const onPages = (doc: OpenDoc) => (b: { source: number }) => doc.pages.some(p => p.source === b.source)


/** A signature she placed on the box's page that sits on the box (it may run over its ends a little). */
export function isSigned(sign: SignBox, doc: OpenDoc): boolean {
  const pages = new Set(doc.pages.filter(p => p.source === sign.source).map(p => p.id))
  const b = sign.box
  return doc.overlays.some(o => o.kind === 'signature' && pages.has(o.pageId) && near(o.box, b))
}

/** "Signature" and "Date", with the page added when the same word names more than one row. */
function named(rows: { name: string; word: string; source: number }[], doc: OpenDoc): AskedBox[] {
  const pageOf = (source: number) => doc.pages.findIndex(p => p.source === source)
  return rows.map(r => {
    const twice = rows.filter(x => x.word === r.word).length > 1
    const at = pageOf(r.source)
    const label = twice && at >= 0 ? `${r.word}, page ${at + 1}` : r.word
    return { name: r.name, label, ...(at >= 0 ? { pageId: doc.pages[at].id } : {}) }
  })
}

/** Signature boxes not signed yet and date boxes still empty, as rows for the still-empty step. */
export function signDateEmpty(doc: OpenDoc, fields: FormField[], lines: SignLine[]): AskedBox[] {
  const signs = signBoxes(fields, lines).filter(s => onPages(doc)(s) && !isSigned(s, doc) && !hasValue(doc.fields[s.name]))
  const dates = herDates(fields, lines, f => !hasValue(doc.fields[f.name])).filter(d => onPages(doc)(d.field))
  return named([
    ...signs.map(s => ({ name: s.name, word: 'Signature', source: s.source })),
    ...dates.map(d => ({ name: d.field.name, word: 'Date', source: d.field.source })),
  ], doc)
}
