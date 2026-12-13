import { statusLine, type FieldStatus } from '../../shared/fieldStatus'
import type { FormField } from '../../shared/types'
import { marginTops, underTops } from './marginTop'
import type { NoteKind } from './noteKind'
import { isPart, shortLabel, partBase } from '../../shared/tagLabel'

type Kind = Exclude<NoteKind, null>
interface Noted { f: FormField; kind: Kind }

/** One box's tag: what it shows, its top in the margin (wide screens) and under its box (phones), in px. */
export interface Tag { kind: Kind; top: number; under: number }

/** The words a tag shows. */
export function tagText(f: FormField, kind: Kind, status: FieldStatus | undefined): string {
  if (kind === 'review') return 'Check suggestion'
  if (kind === 'later') return `Later · ${shortLabel(f.label)}`
  return statusLine(status) ?? ''
}

/** Only the first part of a box in parts gets a pill ("Later", "Check suggestion"), so pills on one row never collide. */
function onePillPerBox(noted: Noted[], focused: string | null): Noted[] {
  const seen = new Set<string>()
  return noted.filter(({ f, kind }) => {
    if (kind === 'source' || f.name === focused || !isPart(f.label)) return true
    const key = `${kind}:${partBase(f.label)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** About how wide a tag under a box is, in px (11 px letters, padding, at most 200 px). */
const tagWidth = (text: string) => Math.min(200, text.length * 6.5 + 24)

/** Under its box, right-aligned for a box on the right half of the page. */
function underTag({ f, kind }: Noted, status: FieldStatus | undefined, size: { width: number; height: number }) {
  const { x, y, w, h } = f.box
  const width = tagWidth(tagText(f, kind, status))
  const left = x > 0.5 ? (x + w) * size.width - width : x * size.width
  return { top: (y + h) * size.height, left, right: left + width }
}

/** Each named box's tag, placed so tags never cover each other: in the margin beside its row, or under its box. */
export function tagsFor(mine: FormField[], kindOf: (f: FormField) => NoteKind, statusOf: (f: FormField) => FieldStatus | undefined,
  size: { width: number; height: number }, focused: string | null): Map<FormField, Tag> {
  const firsts = mine.filter((f, i) => mine.findIndex(g => g.name === f.name) === i)
  const noted = onePillPerBox(firsts.flatMap(f => { const kind = kindOf(f); return kind ? [{ f, kind }] : [] }), focused)
  const tops = marginTops(noted.map(({ f }) => (f.box.y + f.box.h / 2) * size.height))
  const unders = underTops(noted.map(n => underTag(n, statusOf(n.f), size)))
  return new Map(noted.map(({ f, kind }, i) => [f, { kind, top: tops[i], under: unders[i] }]))
}
