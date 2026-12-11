import { isOtherSection, readLabel, type DetailKind, type LabelRead } from './detailKinds'
import { splitValue, valueFor, type ValueContext } from './detailValues'
import type { PersonDetails } from './personDetails'
import type { FieldChoice } from './types'

/** The parts of a form box the matcher reads. Both FormField and the AI's field fit. */
export interface MatchField {
  name: string
  type: 'text' | 'checkbox' | 'radio' | 'choice'
  label?: string
  section?: string
  /** Set for a box in a table row. */
  row?: string
  /** Page number as shown; falls back to `source`. */
  page?: number
  source?: number
  options?: FieldChoice[]
  readOnly?: boolean
}

export interface Proposal {
  name: string
  value: string
  /** 'check': a guess she should look at (today's date, her age, a home phone, a bare "Address"). */
  confidence: 'high' | 'check'
}

export interface MatchResult {
  proposals: Proposal[]
  /** Some boxes could be hers or another person's, so they were left empty. */
  twoPeople: boolean
}

/** A field with its place in the list, what it asks, its block (run) and whether it is hers. */
interface Box { f: MatchField; i: number; read: LabelRead; page: number; run: number; mine: boolean }

const CHECK = new Set<DetailKind>(['today', 'age', 'homePhone', 'address'])

const pageOf = (f: MatchField) => f.page ?? f.source ?? 0
/**
 * A blank line the app found on the page (see readBlanks), not a real form box. On a page
 * with real boxes, the form's maker boxed everything she fills: leftover lines are for the office.
 */
const isBlankLine = (f: MatchField) => f.name.startsWith('blank:')

/**
 * Whose each box is. Boxes next to each other that ask for details (a block) share an owner:
 * once a box in the block names someone else (Employer name, the court…), the rest of the block is theirs.
 */
function placeBoxes(fields: MatchField[]): Box[] {
  const boxedPages = new Set(fields.filter(f => !isBlankLine(f)).map(pageOf))
  let run = 0
  let other = false
  let lastPage = NaN
  return fields.map((f, i) => {
    const read = readLabel(f.label ?? '')
    const page = pageOf(f)
    const inBlock = read.kind !== null || read.other
    if (!inBlock || page !== lastPage || (read.self && other)) { run++; other = false }
    lastPage = page
    if (read.other || isOtherSection(f.section)) other = true
    const leftover = isBlankLine(f) && boxedPages.has(page)
    // A box in a table row is one of a list of people (household, children).
    const fillable = (f.type === 'text' || f.type === 'choice') && !f.readOnly && read.kind !== null && !leftover && !f.row
    return { f, i, read, page, run: inBlock ? run : -1, mine: fillable && !other }
  })
}

/** A choice box only for a state; never a checkbox or radio. */
const fitsType = (b: Box) => b.f.type === 'text' || b.read.kind === 'state' || b.read.kind === 'licenseState'

function groupBy<T>(items: T[], key: (t: T) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const t of items) groups.set(key(t), [...(groups.get(key(t)) ?? []), t])
  return [...groups.values()]
}

/**
 * Boxes that ask the same thing twice: we can't tell which one is hers.
 * Twice in one block (Address, Address) is one answer on two lines: skip those boxes.
 * In different blocks, each block is a different person: skip those whole blocks, except
 * the block she signs ("Print name", "Your…"). Looks across one page, or across the whole
 * form when it has two sides (Petitioner and Respondent).
 */
function dropRepeats(boxes: Box[], all: Box[], wholeForm: boolean): { kept: Box[]; repeats: boolean } {
  const signerRuns = new Set(all.filter(b => b.read.self).map(b => b.run))
  const dropBox = new Set<Box>()
  const dropRun = new Set<number>()
  let repeats = false
  for (const group of groupBy(boxes, b => `${wholeForm ? '' : b.page}|${b.read.part}|${b.read.base}`)) {
    if (group.length < 2) continue
    const lines = group.every((b, i) => i === 0 || b.i === group[i - 1].i + 1)
    const signers = group.filter(b => signerRuns.has(b.run))
    // Two signer blocks on one page are two people signing (a joint form).
    const twoSigners = new Set(signers.map(b => b.page)).size < signers.length
    const signer = lines || twoSigners ? [] : signers
    for (const b of group) if (!signer.includes(b)) dropBox.add(b)
    if (lines || group[0].read.kind === 'today') continue
    repeats = true
    for (const b of group) if (!signer.includes(b)) dropRun.add(b.run)
  }
  return { kept: boxes.filter(b => !dropBox.has(b) && !dropRun.has(b.run)), repeats }
}

function contextFor(b: Box, all: Box[], today: Date): ValueContext {
  const run = new Set(all.filter(x => x.run === b.run && x.read.kind).map(x => x.read.kind!))
  return { hint: b.read.hint, today, run, options: b.f.options }
}

/** Values for a box split into parts: the unsplit box with the same words, then "(part 2)", "(part 3)"… */
function splitProposals(boxes: Box[], all: Box[], p: PersonDetails, today: Date): Map<Box, string> {
  const out = new Map<Box, string>()
  const groups = new Map<string, Box[]>()
  for (const b of boxes) {
    const k = `${b.page}|${b.read.base}`
    groups.set(k, [...(groups.get(k) ?? []), b])
  }
  for (const group of groups.values()) {
    if (!group.some(b => b.read.part >= 2)) continue
    const parts = [...group].sort((a, b) => (a.read.part || 1) - (b.read.part || 1))
    const inOrder = parts.every((b, i) => (b.read.part || 1) === i + 1)
    const values = inOrder ? splitValue(parts[0].read.kind!, p, parts.length, contextFor(parts[0], all, today)) : null
    parts.forEach((b, i) => out.set(b, values?.[i] ?? ''))
  }
  return out
}

/**
 * A form with two sides (Petitioner and Respondent): she could be either, so only the blocks
 * that are surely hers: the one she signs ("Print name", "Your…"), and the filer's block at the
 * top that comes before any side is named.
 */
function onlySure(boxes: Box[], all: Box[]): Box[] {
  const signerRuns = new Set(all.filter(b => b.read.self).map(b => b.run))
  const firstParty = all.find(b => b.read.party)!.i
  return boxes.filter(b => signerRuns.has(b.run) || b.i < firstParty)
}

/**
 * Propose values for the boxes on a form from her saved details. Pure: no AI, no network.
 * Only her own boxes: never ones for an employer, landlord, office use, the court, a spouse,
 * references or emergency contacts. When a box could be hers or someone else's, it stays empty.
 */
export function matchDetails(fields: MatchField[], person: PersonDetails, today = new Date()): MatchResult {
  const all = placeBoxes(fields)
  const party = all.some(b => b.read.party)
  const { kept: unique, repeats } = dropRepeats(all.filter(b => b.mine && fitsType(b)), all, party)
  const kept = party ? onlySure(unique, all) : unique
  const hasPhone = kept.some(b => b.read.kind === 'phone')
  const usable = kept.filter(b => !(b.read.kind === 'homePhone' && hasPhone))
  const split = splitProposals(usable, all, person, today)
  const proposals: Proposal[] = []
  for (const b of usable) {
    const kind = b.read.kind!
    const value = split.has(b) ? split.get(b)! : valueFor(kind, person, contextFor(b, all, today))
    if (value) proposals.push({ name: b.f.name, value, confidence: CHECK.has(kind) ? 'check' : 'high' })
  }
  return { proposals, twoPeople: repeats || party }
}
