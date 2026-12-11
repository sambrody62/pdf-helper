import { useCallback, useEffect, useRef, useState } from 'react'
import { AiServiceError, type ServiceAnswer } from '../../shared/aiService'
import { YOU_TOLD_US, addFacts, factsForAi, listFacts, type Fact } from '../../shared/factStore'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import type { FieldValues } from '../../shared/types'
import { readAiFields, type AiField } from './describeFields'
import { loadDetails } from './details'
import { askForFill, plainError, type Question } from './fillClient'
import { mergeRows, type Suggestion } from './fillRows'
import { detailsForService, hideNumbers, putBackPrivate } from './privateNumbers'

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
const NOTHING = "The AI didn't find anything to fill. Add more in \"My details\" or \"My documents\", then try again."
export const CANT_READ = "We couldn't read the boxes on this PDF. Try again, or use Type text instead."
export const NOT_READY = 'The PDF is still opening. Try again in a moment.'
const FILLING = 'The AI is filling in your answers. This can take a minute…'

interface Session { fields: AiField[]; facts: Fact[]; answers: ServiceAnswer[] }

const listFactsSafe = () => listFacts().catch((): Fact[] => [])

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

/** What this round sends: no private number in details, facts or answers. */
function request(s: Session) {
  const d = loadDetails()
  const hide = (t: string) => hideNumbers(t, d)
  return {
    fields: s.fields,
    details: detailsForService(d),
    facts: factsForAi(s.facts).map(f => ({ ...f, text: hide(f.text), source: hide(f.source) })),
    answers: s.answers.map(a => ({ question: hide(a.question), answer: hide(a.answer) })),
  }
}

/** One round with the AI: new rows over the old ones, and its next questions. */
async function ask(old: Suggestion[], s: Session, { stop, show }: Run) {
  try {
    const result = await askForFill(request(s), stop.signal)
    const rows = mergeRows(old, result, s.fields, s.facts)
    show(rows.length || result.questions.length
      ? { step: 'review', rows, questions: result.questions }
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
export function useAiFill(pdf: PDFDocumentProxy | null, sources: number[]) {
  const [state, setState] = useState<AiFillState>({ step: 'working', text: 'Reading the form…' })
  const start = useRun(setState)
  const session = useRef<Session>({ fields: [], facts: [], answers: [] })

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
    session.current = { fields, facts: await listFactsSafe(), answers: [] }
    await ask([], session.current, run)
  }, [pdf, sources, start])

  const next = useCallback(async (replies: Reply[]) => {
    if (state.step !== 'review') return
    const run = start()
    const rows = state.rows
    run.show({ step: 'review', rows, questions: state.questions, busy: true })
    const s = session.current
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
  return putBackPrivate(values, loadDetails())
}
