import { useCallback, useEffect, useRef, useState } from 'react'
import { AiServiceError, type ServiceAnswer, type ServiceExcerpt } from '../../shared/aiService'
import { YOU_TOLD_US, addFacts, factsForAi, listFacts, type Fact } from '../../shared/factStore'
import { instructionsFor, type InstructionPassage } from '../../shared/formNotes'
import { loadPaperPages } from '../../shared/paperPages'
import { selectExcerpts, type SearchPage } from '../../shared/paperSearch'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import type { FieldValues } from '../../shared/types'
import { readAiFields, type AiField } from './describeFields'
import { loadDetails } from '../../shared/myDetails'
import { askForFill, plainError, type Question } from './fillClient'
import { mergeRows, type Suggestion } from './fillRows'
import { detailsForService, hideInFields, hideNumbers, putBackPrivate } from '../../shared/privateNumbers'

export type { Suggestion } from './fillRows'

export type AiFillState =
  | { step: 'working'; text: string }
  /** She has no access code yet, or it stopped working. */
  | { step: 'code' }
  | { step: 'review'; rows: Suggestion[]; questions: Question[]; busy?: boolean; error?: string }
  | { step: 'message'; text: string; canRetry: boolean }

/** One answer from the questions; `save` keeps it as a fact for next time. */
export interface Reply extends ServiceAnswer { save: boolean }

export const NO_BOXES = 'This PDF has no boxes to fill. Use Type text instead.'
const NOTHING = "The AI didn't find anything to fill. Add more under You in the ••• menu, then try again."
export const CANT_READ = "We couldn't read the boxes on this PDF. Try again, or use Type text instead."
export const NOT_READY = 'The PDF is still opening. Try again in a moment.'
const FILLING = 'The AI is filling in your answers. This can take a minute…'

interface Session {
  fields: AiField[]
  facts: Fact[]
  answers: ServiceAnswer[]
  /** The form's instructions and her notes about it. */
  instructions: InstructionPassage[]
  /** Her papers' kept pages, searched on this device for what the form needs. */
  pages: SearchPage[]
  /** Every question asked so far: more words to search her papers with. */
  asked: string[]
  /** The passages sent in the last round, to name where an answer came from. */
  excerpts: ServiceExcerpt[]
  /** Boxes she will find later: not asked about again in this fill. */
  later: Set<string>
}

const listFactsSafe = () => listFacts().catch((): Fact[] => [])
// Missing instructions or papers never stop a fill; it just has less to go on.
const instructionsSafe = (bytes: Uint8Array | null) => (bytes ? instructionsFor(bytes).catch((): InstructionPassage[] => []) : [])
const pagesSafe = () => loadPaperPages().catch((): SearchPage[] => [])

async function newSession(fields: AiField[], bytes: Uint8Array | null): Promise<Session> {
  const [facts, instructions, pages] = await Promise.all([listFactsSafe(), instructionsSafe(bytes), pagesSafe()])
  return { fields, facts, answers: [], instructions, pages, asked: [], excerpts: [], later: new Set() }
}

async function saveReplies(replies: Reply[], s: Session) {
  const fresh = replies.filter(x => x.save)
    .map(r => ({ docId: null, text: `${r.question} ${r.answer}`, source: YOU_TOLD_US, edited: false }))
  if (!fresh.length) return
  const saved = await addFacts(fresh).catch((): Fact[] => [])
  s.facts = [...s.facts, ...saved]
}

interface Run { stop: AbortController; show: (s: AiFillState) => void }

/** Each run cancels the one before it; closing the panel cancels the last. */
function useRun(setState: (s: AiFillState) => void): () => Run {
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  return useCallback(() => {
    current.current?.abort()
    const stop = new AbortController()
    current.current = stop
    return { stop, show: s => { if (!stop.signal.aborted) setState(s) } }
  }, [setState])
}

/** What to search her papers for: the boxes' words, their sections, and the questions asked. */
const needs = (s: Session) => [...new Set([...s.fields.flatMap(f => [f.label ?? '', f.section ?? '']), ...s.asked])].filter(Boolean)

/**
 * What this round sends: no private number in boxes, details, facts, answers, instructions or passages.
 * This round's passages stay on the session, with their papers' real titles, to say where answers came from.
 */
function request(s: Session) {
  const d = loadDetails()
  const hide = (t: string) => hideNumbers(t, d)
  s.excerpts = selectExcerpts(needs(s), s.pages, hide)
  return {
    fields: hideInFields(s.fields, d),
    details: detailsForService(d),
    facts: factsForAi(s.facts).map(f => ({ ...f, text: hide(f.text), source: hide(f.source) })),
    answers: s.answers.map(a => ({ question: hide(a.question), answer: hide(a.answer) })),
    instructions: s.instructions.map(x => ({ ...x, title: hide(x.title), text: hide(x.text) })),
    excerpts: s.excerpts.map(x => ({ ...x, text: hide(x.text), source: hide(x.source) })),
  }
}

/** A question is not asked again when every box it fills is one she will find later. */
const notLater = (s: Session) => (q: Question) => !q.fields.length || q.fields.some(f => !s.later.has(f))

/** One round with the AI: new rows over the old ones, and its next questions. */
async function ask(old: Suggestion[], s: Session, { stop, show }: Run) {
  try {
    const result = await askForFill(request(s), stop.signal)
    const rows = mergeRows(old, result, s.fields, { facts: s.facts, excerpts: s.excerpts, instructions: s.instructions })
    const questions = result.questions.filter(notLater(s))
    s.asked = [...new Set([...s.asked, ...questions.map(q => q.text)])]
    show(rows.length || questions.length
      ? { step: 'review', rows, questions }
      : { step: 'message', text: NOTHING, canRetry: true })
  } catch (e) {
    if (e instanceof AiServiceError && e.code === 'code') return show({ step: 'code' })
    const { text, canRetry } = plainError(e)
    show(old.length ? { step: 'review', rows: old, questions: [], error: text } : { step: 'message', text, canRetry })
  }
}

/**
 * Reads the boxes, asks the hosted AI, and keeps the review rows and its questions.
 * `next` sends her answers for another round. A new run, or the panel closing, cancels the one before it.
 */
export function useAiFill(pdf: PDFDocumentProxy | null, sources: number[], bytes: Uint8Array | null) {
  const [state, setState] = useState<AiFillState>({ step: 'working', text: 'Reading the form…' })
  const start = useRun(setState)
  const session = useRef<Session>({ fields: [], facts: [], answers: [], instructions: [], pages: [], asked: [], excerpts: [], later: new Set() })

  const run = useCallback(async () => {
    const run = start()
    if (!pdf) return run.show({ step: 'message', text: NOT_READY, canRetry: true })
    run.show({ step: 'working', text: 'Reading the form…' })
    let fields: AiField[]
    try {
      fields = await readAiFields(pdf, sources)
    } catch {
      return run.show({ step: 'message', text: CANT_READ, canRetry: true })
    }
    if (fields.every(f => f.readOnly)) return run.show({ step: 'message', text: NO_BOXES, canRetry: false })
    run.show({ step: 'working', text: FILLING })
    session.current = await newSession(fields, bytes)
    await ask([], session.current, run)
  }, [pdf, sources, bytes, start])

  /** Send her answers; `later` boxes are not asked about again in this fill. */
  const next = useCallback(async (replies: Reply[], later: string[] = []) => {
    if (state.step !== 'review') return
    const s = session.current
    later.forEach(f => s.later.add(f))
    // Everything left for later: nothing new to tell the AI, so don't pay for another round.
    if (!replies.length) return setState({ step: 'review', rows: state.rows, questions: [] })
    const run = start()
    const rows = state.rows
    run.show({ step: 'review', rows, questions: state.questions, busy: true })
    s.answers = [...s.answers, ...replies.map(({ question, answer }) => ({ question, answer }))]
    await saveReplies(replies, s)
    await ask(rows, s, run)
  }, [state, start])

  const finish = useCallback(() => setState(s => (s.step === 'review' ? { ...s, questions: [], error: undefined } : s)), [])
  const setRows = useCallback((rows: Suggestion[]) => setState(s => (s.step === 'review' ? { ...s, rows } : s)), [])
  return { state, run, next, finish, setRows, fields: () => session.current.fields }
}

/** The ticked answers, with her private numbers put back in on this device. */
export function chosenValues(rows: Suggestion[]): FieldValues {
  const values: FieldValues = {}
  for (const r of rows) if (r.use) values[r.field.name] = r.value
  return putBackPrivate(values, loadDetails(), rows.map(r => r.field))
}
