import { AiServiceError } from '../../shared/aiService'
import type { Notice } from '../../shared/notice/NoticeContext'
import type { PanelRequest } from '../../shared/panels/types'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { readPicturesChoice } from '../../shared/photoReadChoice'
import type { ServiceAnswer } from '../../shared/aiService'
import { askRound, evidenceOf, newSession, type Session } from './aiSession'
import { applyRows, type Applied, type Target } from './applyRows'
import { readAiFields, type AiField } from './describeFields'
import { detailRows } from './detailRows'
import { plainError, type Question } from './fillClient'
import {
  CANT_READ, FILLING, NO_AI, NO_AI_WROTE, NO_BOXES, NOT_READY, PHOTO_ONLY, NOTHING_NEW, OFFLINE, READING, TWO_PEOPLE, allSet, checkFirst, toAnswer, toCheck,
} from './fillMessages'
import type { Evidence } from './sureRule'

/** Where one Fill is: working, waiting for the access code, asking her questions, or not running. */
export type FillStep =
  /** `undone`: she just undid the last Fill, so the cards close until the next Fill. */
  | { step: 'idle'; undone?: true }
  | { step: 'working'; text: string }
  | { step: 'code' }
  | { step: 'asking'; questions: Question[]; busy?: boolean }

/**
 * What this Fill has done so far, for the message at the end. `noAi`: she cancelled the access code.
 * `undoable`: answers and suggestions Undo could take back (not those from her own replies).
 */
export interface Tally { wrote: number; undoable: number; twoPeople: boolean; offline: boolean; noAi: boolean; waiting: Set<string> }

export const newTally = (): Tally => ({ wrote: 0, undoable: 0, twoPeople: false, offline: false, noAi: false, waiting: new Set() })

/** One run of Fill: where answers go, and how it talks to her. Nothing shows once `signal` aborts. */
export interface Run extends Target {
  /** Resolves once the answers saved in the PDF are read (or the run stops): until then nothing is written. */
  ready: () => Promise<void>
  show: (s: FillStep) => void
  say: (n: Notice) => void
  openPanel: (p: PanelRequest) => void
  /** Closes the Fill panel if it is open, so the questions beside their boxes can show. */
  closeFill: () => void
  /** Runs this same step again (Try again). */
  retry: () => void
  /** The AI needs an access code: ask for it, then go on with this step. */
  needCode: () => void
  /** Undo for this Fill: takes back what it wrote and drops its questions. */
  undo: () => void
  /** This Fill is still the one Undo can take back (a save or a newer Fill ends that). */
  undoable: () => boolean
  session: { current: Session }
  tally: { current: Tally }
}

/** Matches from her saved details are sure on their own; there is nothing to check them against. */
const NO_EVIDENCE: Evidence = { details: [], replies: [], told: [], papers: [], theirs: new Set() }

function fail(r: Run, text: string, canRetry: boolean) {
  r.show({ step: 'idle' })
  r.say({ text, tone: 'error', ...(canRetry ? { action: { label: 'Try again', run: r.retry } } : {}) })
}

/** A photo page nobody read yet: the first time, ask whether the AI may read it; after "Not now", offer it. */
function askToRead(r: Run) {
  r.show({ step: 'idle' })
  const read = () => r.openPanel({ id: 'read' })
  if (!readPicturesChoice()) return read()
  r.say({ text: PHOTO_ONLY, tone: 'info', action: { label: 'Read the picture', run: read } })
}

function record(r: Run, done: Applied) {
  r.tally.current.wrote += done.wrote
  r.tally.current.undoable += done.undoable
  done.waiting.forEach(n => r.tally.current.waiting.add(n))
}

/** An Undo button for the message, once this Fill wrote or suggested something Undo can still take back. */
function undoable(r: Run): Pick<Notice, 'action'> {
  return r.tally.current.undoable && r.undoable() ? { action: { label: 'Undo', run: r.undo } } : {}
}

/**
 * Answers on the paper still waiting for her check, from an earlier Fill or this one (this run's may not
 * show in the document yet): any she used or typed over since don't count.
 */
function waitingIn(r: Run): number {
  const status = r.doc()?.status ?? {}
  const acted = (n: string) => ['filled', 'typed'].includes(status[n]?.kind ?? '')
  const earlier = Object.keys(status).filter(n => status[n].kind === 'review')
  return new Set([...earlier, ...[...r.tally.current.waiting].filter(n => !acted(n))]).size
}

/** The end of a Fill: one message saying how it went. Answers waiting for her check show one at a time on the paper. */
export function endRun(r: Run) {
  const doc = r.doc()
  const t = r.tally.current
  const waiting = waitingIn(r)
  r.show({ step: 'idle' })
  r.closeFill()
  const check = waiting ? toCheck(waiting) : ''
  const warning = [t.offline && OFFLINE, t.twoPeople && TWO_PEOPLE].filter(Boolean).join(' ')
  const undo = undoable(r)
  if (warning) r.say({ text: [warning, check].filter(Boolean).join(' '), tone: 'warning', ...undo })
  else if (check) r.say({ text: check, tone: 'info', ...undo })
  else if (t.noAi) r.say({ text: t.wrote ? NO_AI_WROTE : NO_AI, tone: 'info', ...undo })
  else r.say({ text: t.wrote ? allSet(!!doc?.overlays.some(o => o.kind === 'signature')) : NOTHING_NEW, tone: 'success', ...undo })
}

/**
 * One round with the AI. `keep`: the questions on screen, kept when the round fails so her answers stay.
 * `last`: her final answers ("That's all for now"): the AI's answers are written in, then Fill ends without asking more.
 */
export async function aiRound(r: Run, keep?: Question[], last = false) {
  const s = r.session.current
  try {
    const { rows, questions } = await askRound(s, r.signal)
    if (r.signal.aborted) return
    record(r, await applyRows(rows, evidenceOf(s), s.fields, r, !r.tally.current.wrote))
    if (r.signal.aborted) return
    if (!questions.length || last) return endRun(r)
    r.show({ step: 'asking', questions })
    r.closeFill()
    const waiting = waitingIn(r)
    r.say({ text: [toAnswer(questions.length), waiting && checkFirst(waiting)].filter(Boolean).join(' '), tone: 'info', ...undoable(r) })
  } catch (e) {
    if (r.signal.aborted) return
    if (e instanceof AiServiceError && e.code === 'code') return r.needCode()
    const { text, canRetry } = plainError(e)
    fail(r, text, canRetry)
    if (keep) r.show({ step: 'asking', questions: keep })
  }
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

async function readFields(r: Run, pdf: PDFDocumentProxy, sources: number[]): Promise<AiField[] | null> {
  try {
    return await readAiFields(pdf, sources, r.doc()?.photoRead)
  } catch {
    fail(r, CANT_READ, true)
    return null
  }
}

/**
 * Fill from the start: her saved details first (on this device, works offline), then the AI.
 * `answers`: her replies from a Fill she undid, sent again so she isn't asked twice.
 */
export async function firstRound(r: Run, pdf: PDFDocumentProxy | null, sources: number[], bytes: Uint8Array | null, answers: ServiceAnswer[] = []) {
  if (!pdf) return fail(r, NOT_READY, true)
  r.show({ step: 'working', text: READING })
  const read = await readFields(r, pdf, sources)
  if (!read || r.signal.aborted) return
  // Lines in a photo the AI hasn't read are left to her: neither her details nor the AI can tell what they ask.
  const fields = read.filter(f => !f.photo)
  if (fields.every(f => f.readOnly)) return read.some(f => f.photo) ? askToRead(r) : fail(r, NO_BOXES, false)
  await r.ready()
  if (r.signal.aborted) return
  const local = detailRows(fields)
  r.tally.current = { ...newTally(), twoPeople: local.twoPeople }
  record(r, await applyRows(local.rows, NO_EVIDENCE, fields, r, true))
  if (r.signal.aborted) return
  if (offline()) {
    r.tally.current.offline = true
    return endRun(r)
  }
  r.show({ step: 'working', text: FILLING })
  r.session.current = { ...await newSession(fields, bytes), answers }
  if (!r.signal.aborted) await aiRound(r)
}
