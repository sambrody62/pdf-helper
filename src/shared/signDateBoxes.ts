import { asksToSign } from './blankLabels'
import type { SignLine } from './blankLines'
import { dateOffers, type DateOffer } from './dateBox'
import { hasValue } from './docReducer'
import { readLabel } from './detailKinds'
import type { AskedBox, Box, FormField, OpenDoc } from './types'

/** A place to sign: a form box whose words ask for a signature, or a line to sign on. */
export interface SignBox {
  name: string
  label: string
  /** Page index in the ORIGINAL PDF. */
  source: number
  box: Box
}

/** Words that ask for her signature; a lawyer's or an employer's signature is not hers to give. */
const hers = (label: string) => asksToSign(label) && !readLabel(label).other

/** The places to sign, in the form's order: form boxes first, then the lines found on the paper. */
export function signBoxes(fields: FormField[], lines: SignLine[]): SignBox[] {
  const boxes = fields.filter(f => f.type === 'text' && hers(f.label))
    .map(({ name, label, source, box }) => ({ name, label, source, box }))
  return [...boxes, ...lines.filter(l => hers(l.label))]
}

/**
 * The date boxes still empty that go with her signature: on a page where she signs, or anywhere when the form has
 * no place for her to sign. A date beside a lawyer's signature is not hers.
 */
export function herDates(fields: FormField[], lines: SignLine[], isEmpty: (f: FormField) => boolean): DateOffer[] {
  const signPages = new Set(signBoxes(fields, lines).map(s => s.source))
  return dateOffers(fields, isEmpty).filter(d => !signPages.size || signPages.has(d.field.source))
}

/** How far above or below the line a signature may sit and still be on it, as a share of the page. */
const REACH = 0.04

/** A signature she placed on the box's page that sits on the box (it may run over its ends a little). */
export function isSigned(sign: SignBox, doc: OpenDoc): boolean {
  const pages = new Set(doc.pages.filter(p => p.source === sign.source).map(p => p.id))
  const b = sign.box
  return doc.overlays.some(o => o.kind === 'signature' && pages.has(o.pageId)
    && o.box.x < b.x + b.w && o.box.x + o.box.w > b.x
    && o.box.y < b.y + b.h + REACH && o.box.y + o.box.h > b.y - REACH)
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
  const signs = signBoxes(fields, lines).filter(s => !isSigned(s, doc) && !hasValue(doc.fields[s.name]))
  const dates = herDates(fields, lines, f => !hasValue(doc.fields[f.name]))
  return named([
    ...signs.map(s => ({ name: s.name, word: 'Signature', source: s.source })),
    ...dates.map(d => ({ name: d.field.name, word: 'Date', source: d.field.source })),
  ], doc)
}
