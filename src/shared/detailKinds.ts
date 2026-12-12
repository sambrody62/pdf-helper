import { FILLER, isOtherLabel, isPartyLabel, PHRASES, plainWords, SYNONYM } from './detailWords'

export { isOtherSection } from './detailWords'

/** Which of her details a box asks for. */
export type DetailKind =
  | 'fullName' | 'fullNameInitial' | 'lastFirst' | 'lastFirstInitial' | 'firstName' | 'middleName' | 'middleInitial' | 'firstMiddleInitial' | 'lastName'
  | 'nameAddress' | 'address' | 'street' | 'fullAddress' | 'apt'
  | 'city' | 'state' | 'zip' | 'cityState' | 'cityZip' | 'stateZip' | 'cityStateZip'
  | 'phone' | 'homePhone' | 'areaCode' | 'email' | 'birthday' | 'age' | 'ssn' | 'ein' | 'license' | 'licenseState' | 'today'

export interface LabelRead {
  kind: DetailKind | null
  /** The box's words say it is about someone else (employer, court, landlord…). */
  other: boolean
  /** The box's words say it is hers ("Your name", "My phone"). */
  self: boolean
  /** A box for one side's name in a case (Petitioner, Respondent…). */
  party: boolean
  /** N from "(part N)" for a box split into parts; 0 when not split. */
  part: number
  /** The label in plain words without "(part N)": the same for every part of one split box. */
  base: string
  /** Words in brackets, e.g. "first middle last" or "mm-dd-yyyy". */
  hint: string
}

const LINE_NO = /^\s*(\d{1,2}[a-z]?\.?|\d{1,2}\([a-z]\)|\([a-z0-9]{1,2}\)|[a-z][.)])(\s+|\s*[–—-]\s*)/i

function stripNumbering(label: string): string {
  let s = label.trim()
  for (let i = 0; i < 3 && LINE_NO.test(s); i++) s = s.replace(LINE_NO, '')
  return s.replace(/^[\s–—-]+/, '')
}

/**
 * Brackets come out as hints (inner ones first); what is left is the main words.
 * A label all in (round brackets) is its own main words, like "(TYPE OR PRINT NAME)".
 * One all in [square brackets] is a note to a question beside it, so it has no main words.
 */
function splitHints(label: string): { main: string; hint: string } {
  const hints: string[] = []
  let main = label
  for (let before = ''; before !== main;) {
    before = main
    main = main.replace(/[([]([^()[\]]*)[)\]]/g, (_, h: string) => { hints.push(h); return ' ' })
  }
  const hint = hints.join(' ').toLowerCase()
  if (/[a-z]/i.test(main)) return { main, hint }
  return /^\W*\[/.test(label) ? { main: '', hint } : { main: hint, hint }
}

function words(main: string): string[] {
  let s = ` ${plainWords(main)} `
  for (const [re, to] of PHRASES) s = s.replace(re, ` ${to} `)
  return s.split(' ').filter(Boolean).map(w => SYNONYM[w] ?? w)
}

const NAME_WORDS = new Set(['name', 'first', 'middle', 'last', 'mi'])
const PLACE_KINDS: Record<string, DetailKind> = {
  city: 'city', state: 'state', zip: 'zip', 'city state': 'cityState', 'city zip': 'cityZip',
  'state zip': 'stateZip', 'city state zip': 'cityStateZip',
}
const SINGLE: Record<string, DetailKind> = {
  apt: 'apt', street: 'street', 'address street': 'street', 'address email': 'email', email: 'email', areacode: 'areaCode',
  'areacode phone': 'areaCode', birth: 'birthday', 'birth date': 'birthday', age: 'age', ssn: 'ssn', ein: 'ein', dl: 'license',
  'dl state': 'licenseState', date: 'today', today: 'today', 'date today': 'today', 'date signed': 'today',
  'date signed today': 'today',
}

function nameKind(ws: string[], hint: string): DetailKind | null {
  const has = (w: string) => ws.includes(w)
  const lastFirst = (list: string[]) => list.indexOf('last') >= 0 && list.indexOf('last') < list.indexOf('first')
  const initial = (list: string[]) => list.includes('mi') || list.includes('initial')
  if (has('first') && has('last')) return !lastFirst(ws) ? 'fullName' : has('mi') ? 'lastFirstInitial' : 'lastFirst'
  if (has('first')) return has('mi') ? 'firstMiddleInitial' : has('middle') ? null : 'firstName'
  if (has('middle')) return has('mi') ? null : 'middleName'
  if (has('mi')) return 'middleInitial'
  const h = words(hint)
  if (lastFirst(h)) return initial(h) ? 'lastFirstInitial' : 'lastFirst'
  return h.includes('first') && initial(h) ? 'fullNameInitial' : 'fullName'
}

/** "Phone [Evening]", "Phone (work)": a second number she hasn't given. */
const NOT_MY_PHONE = new Set(['evening', 'night', 'work', 'business', 'office', 'fax', 'alternate', 'alternative', 'alt', 'other', 'second', 'emergency'])

const ADDRESS_WORDS = new Set(['address', 'street', 'apt', 'city', 'state', 'zip', 'name'])

/** An address box, maybe with its parts or her name listed: "Address", "Street", "Name, address, city, state, ZIP". */
function addressKind(ws: string[], hint: string): DetailKind | null {
  const set = new Set(ws)
  if (!(set.has('address') || set.has('street')) || !ws.every(w => ADDRESS_WORDS.has(w))) return null
  const h = words(hint)
  // "Address (City, state, Zip Code)": the second address line, without the street.
  const place = PLACE_KINDS[[...new Set(h.filter(w => !FILLER.has(w)))].sort().join(' ')]
  if (set.size === 1 && set.has('address') && place) return place
  const withCity = set.has('city') || set.has('zip') || h.includes('city')
  // "Street number and name" is the street's name, not hers.
  if (set.has('name') && set.has('address')) return set.size === 2 || withCity ? 'nameAddress' : null
  if (set.has('name')) return withCity ? null : 'street'
  if (withCity) return 'fullAddress'
  return set.has('street') || h.includes('street') ? 'street' : 'address'
}

function kindOf(ws: string[], hint: string, home: boolean): DetailKind | null {
  if (!ws.length) return null
  if (ws.every(w => NAME_WORDS.has(w))) {
    if (ws.includes('last') && !ws.includes('first')) return ws.every(w => w === 'last' || w === 'name') ? 'lastName' : null
    return nameKind(ws, hint)
  }
  const key = [...new Set(ws)].sort().join(' ')
  if (key === 'phone') {
    const h = words(hint)
    if (h.some(w => NOT_MY_PHONE.has(w))) return null
    return home || h.includes('home') ? 'homePhone' : 'phone'
  }
  return addressKind(ws, hint) ?? PLACE_KINDS[key] ?? SINGLE[key] ?? null
}

/** Words that say the box is hers: "Your name", "Print or type name", "Party without attorney". */
const SELF = /\b(your|my)\b|\b(print|printed|type|typed)\b.*\bname\b|\bname\b.*\b(print|printed|type|typed)\b|\bparty without (an )?attorney\b|\bself represented\b/

/** "State of ___", "appeared before me on this ___": a sentence that runs on into the blank, not a question. */
const RUNS_ON = /\b(of|on|at|to|in|by|for|from|with|this|that|was|were)$/

const PREFIX = /^\s*(section|part|step|item|page|line|question)\s+[0-9ivx]+[a-z]?\b[.,:)]*\s*/i
const SENTENCE = /(?<=[.?!])\s+(?=[A-Z0-9(▶])/
const LINE_TWO = /(^|\s)(line\s*)?([2-9])\s*$/

/**
 * One sentence of a label: what it asks for, with its bracket hints.
 * A "date" box is today only when it stands alone ("Date", "Date signed"): in a long or numbered
 * label it may be another date (a rehire date), so then today needs "today" or "signed".
 */
function sentenceKind(sentence: string, alone: boolean): { kind: DetailKind | null; hint: string } {
  const { main, hint } = splitHints(stripNumbering(sentence.replace(PREFIX, '')))
  if (RUNS_ON.test(plainWords(main))) return { kind: null, hint }
  const ws = words(main)
  const home = ws.includes('home')
  const kind = kindOf(ws.filter(w => w !== 'home' && !FILLER.has(w)), hint, home)
  // "Date (m/d/yyyy)" asks for some date in a set shape (a hearing, a move), not the day she signs.
  const sureToday = (alone && !hint) || ws.includes('today') || ws.includes('signed')
  return { kind: kind === 'today' && !sureToday ? null : kind, hint }
}

/** Sentences, never split inside brackets: "(… P.O. (Post Office) BOX. Include Apt. No.)" is one note. */
function splitSentences(text: string): string[] {
  let depth = 0
  const masked = [...text].map(c => {
    if (c === '(' || c === '[') return depth++ ? '_' : c
    if ((c === ')' || c === ']') && depth > 0) return --depth ? '_' : c
    return depth ? '_' : c
  }).join('')
  const out: string[] = []
  let start = 0
  for (const m of masked.matchAll(new RegExp(SENTENCE, 'g'))) {
    out.push(text.slice(start, m.index))
    start = m.index + m[0].length
  }
  return [...out, text.slice(start)]
}

/**
 * What a box's label asks for, and whether it is about someone else.
 * A long label (a tooltip of several sentences) counts when exactly one sentence names a detail.
 */
export function readLabel(label: string): LabelRead {
  const partMatch = /\s*\(part (\d+)\)\s*$/i.exec(label)
  const part = partMatch ? Number(partMatch[1]) : 0
  const unsplit = (partMatch ? label.slice(0, partMatch.index) : label).trim()
  const whole = stripNumbering(unsplit)
  const base = plainWords(whole)
  const other = isOtherLabel(whole)
  const party = isPartyLabel(whole)
  const self = !other && SELF.test(base)
  const sentences = splitSentences(whole)
  // "3. Date" is a numbered question about some date, not the day she signs.
  const alone = sentences.length === 1 && whole === unsplit
  const found = sentences.map(s => sentenceKind(s, alone)).filter(s => s.kind)
  const one = new Set(found.map(s => s.kind)).size === 1 ? found[0] : null
  const lineTwo = /\[\s*\d+\s*\]|\(line \d+\)/i.test(whole) && LINE_TWO.test(splitHints(whole).hint)
  const twoPrompts = /:[^:]*\p{L}[^:]*:/u.test(whole)
  const plural = /\p{L}\((s|es)\)/iu.test(whole)
  const kind = other || party || lineTwo || twoPrompts || plural || !one ? null : one.kind
  return { kind, other, self, party, part, base, hint: one?.hint ?? '' }
}
