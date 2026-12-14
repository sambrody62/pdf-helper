// What the AI read on a photo page (POST /v1/read-page): for each line found in the photo, the printed
// words that name it, the part of the page it is in, what kind of line it is and whose it is; plus boxes
// to tick the line finder missed. Kept with the photo lines in the PDF (photoLines.ts) and in the open doc.
import type { PhotoLine } from './photoLines'

export type LineKind = 'text' | 'date' | 'signature' | 'checkbox'
export type Whose = 'hers' | 'other'

/** One line, read. `label` and `section` are '' when the AI couldn't tell. */
export interface LineRead { label: string; section: string; kind: LineKind; whose: Whose }

/** A box to tick the AI saw: x, y, w, h as fractions of the unturned page from the top left. */
export interface BoxRead { label: string; whose: Whose; x: number; y: number; w: number; h: number }

/** One page, read: `lines[i]` goes with the page's i-th photo line (null when the AI left it out). */
export interface PageRead { lines: (LineRead | null)[]; boxes: BoxRead[] }

/** A line as the service gets it: its number and the writing space over it, as page fractions. */
export interface ReadPageLine { id: string; x: number; y: number; w: number; h: number }

export interface ReadPageReply { lines: ({ id: string } & LineRead)[]; boxes: BoxRead[] }

const round = (n: number) => Math.round(n * 10000) / 10000

/** The most lines the service reads on one page (server PAGE_LIMITS). */
const MAX_LINES = 150

/** The page's lines numbered from 1 (the first 150), each with the clear room over it (where the label's words are not). */
export function readRequestLines(lines: PhotoLine[]): ReadPageLine[] {
  return lines.slice(0, MAX_LINES).map((l, i) => {
    const top = Math.max(0, l.y - l.room)
    return { id: String(i + 1), x: round(l.x1), y: round(top), w: round(l.x2 - l.x1), h: round(l.y - top) }
  })
}

/** The service's reply as the page's reading, line by line. */
export function pageReadFrom(reply: ReadPageReply, lineCount: number): PageRead {
  const byId = new Map(reply.lines.map(({ id, ...read }) => [id, read]))
  return { lines: Array.from({ length: lineCount }, (_, i) => byId.get(String(i + 1)) ?? null), boxes: reply.boxes }
}

const KINDS = new Set(['text', 'date', 'signature', 'checkbox'])
const WHOSE = new Set(['hers', 'other'])
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string'
const isFraction = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1

export const isLineRead = (v: unknown): v is LineRead =>
  isObj(v) && isText(v.label) && isText(v.section) && KINDS.has(v.kind as string) && WHOSE.has(v.whose as string)

/** A box to tick with a size, inside the page. */
export const isBoxRead = (v: unknown): v is BoxRead =>
  isObj(v) && isText(v.label) && WHOSE.has(v.whose as string) && [v.x, v.y, v.w, v.h].every(isFraction)
  && (v.w as number) > 0 && (v.h as number) > 0 && (v.x as number) + (v.w as number) <= 1 && (v.y as number) + (v.h as number) <= 1

const MAX_WORDS = 200
const MAX_BOXES = 60

/** One line of plain words, at most 200 letters: a label in a PDF's info may hold anything. */
const words = (s: string) => s.replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, MAX_WORDS)

export const cleanLine = ({ label, section, kind, whose }: LineRead): LineRead => ({ label: words(label), section: words(section), kind, whose })
export const cleanBox = ({ label, whose, x, y, w, h }: BoxRead): BoxRead => ({ label: words(label), whose, x, y, w, h })

/** A page's reading from the note in a PDF; null when it is not one. */
export function decodePageRead(v: unknown): PageRead | null {
  if (!isObj(v) || !Array.isArray(v.lines) || !Array.isArray(v.boxes)) return null
  return { lines: v.lines.map(l => (isLineRead(l) ? cleanLine(l) : null)), boxes: v.boxes.filter(isBoxRead).slice(0, MAX_BOXES).map(cleanBox) }
}
