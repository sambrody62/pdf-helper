import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { canUndoFill } from '../../shared/fillUndo'
import { useNotice } from '../../shared/notice/NoticeContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { useFormValues } from '../../shared/useFormFields'
import { emptySession, keepFacts, saveReplies, type Reply } from './aiSession'
import type { AiField } from './describeFields'
import type { BoxMarks, Progress, ProgressUpdate } from './drafts'
import { UNDONE } from './fillMessages'
import { aiRound, endRun, firstRound, newTally, type FillStep, type Run } from './fillRun'
import { rememberBoxes } from './rememberBoxes'

export interface FillSession {
  state: FillStep
  /** Working, or sending her answers: the dock reads "Filling…". */
  busy: boolean
  /** Fill from the start: her saved details, then the AI. */
  start: () => void
  /** Her answers to this part's questions: another round with the AI. */
  next: (replies: Reply[], marks: BoxMarks) => void
  /** Keeps one answer she typed as a fact for next time, as soon as she saves it. */
  saveAnswer: (question: string, answer: string) => void
  /** "That's all for now": stop asking; the answers she gave (if any) go to the AI in one last round first. */
  finish: (marks: BoxMarks, replies?: Reply[]) => void
  /** The last Fill wrote or suggested something she can take back. */
  canUndo: boolean
  /** Undo for the last Fill: its answers and suggestions come off, its questions close. Her own changes stay. */
  undo: () => void
  codeSaved: () => void
  codeCancelled: () => void
  /** The form's boxes as this Fill read them. */
  fields: () => AiField[]
  /** Her drafts and part for the questions named `key`; empty for a new set of questions. */
  progress: (key: string) => Omit<Progress, 'key'>
  updateProgress: (key: string, update: ProgressUpdate) => void
}

type Step = (r: Run) => Promise<void> | void
const IDLE: FillStep = { step: 'idle' }
const START = { drafts: {}, at: 0 }

/** Her drafts and part, kept above the panel. A new set of questions starts empty. */
function useProgress() {
  const [held, setHeld] = useState<Progress>({ key: '', ...START })
  const progress = useCallback((key: string) => (held.key === key ? held : START), [held])
  const updateProgress = useCallback((key: string, update: ProgressUpdate) =>
    setHeld(p => ({ key, ...update(p.key === key ? p : START) })), [])
  const dropProgress = useCallback(() => setHeld({ key: '', ...START }), [])
  return { progress, updateProgress, dropProgress }
}

/**
 * The latest of what a run reads after it starts: the open document, its saved answers (null while they
 * load), and the app's wiring. Updated as the screen changes, before any timer or reply can see it.
 */
function useLive() {
  const { state, dispatch, pdf } = useDoc()
  const { say } = useNotice()
  const panels = usePanels()
  const saved = useFormValues()
  const now = { doc: state.doc, lastFill: state.lastFill, saved, pdf, dispatch, say, panels }
  const live = useRef(now)
  const waiting = useRef<(() => void)[]>([])
  useLayoutEffect(() => {
    live.current = now
    if (now.saved) waiting.current.splice(0).forEach(go => go())
  })
  /** Resolves once the PDF's saved answers are read, or when `signal` aborts. */
  const savedRead = useCallback((signal: AbortSignal) => new Promise<void>(go => {
    if (live.current.saved) return go()
    waiting.current.push(go)
    signal.addEventListener('abort', () => go(), { once: true })
  }), [])
  return { live, savedRead, file: state.doc?.bytes ?? null, canUndo: canUndoFill(state.lastFill) }
}

/**
 * Starts a step as the one current run, cancelling the one before. A run's messages, panels and writes stop
 * once a newer run starts or the PDF changes; the step it shows belongs to the PDF it started on.
 */
function useRunner() {
  const { live, savedRead, file, canUndo } = useLive()
  const [held, setHeld] = useState<{ file: Uint8Array | null; step: FillStep }>({ file: null, step: IDLE })
  const session = useRef(emptySession())
  const tally = useRef(newTally())
  const ctrl = useRef<AbortController | null>(null)
  const last = useRef<Step>(() => {})
  const undo = useRef(() => {})
  useLayoutEffect(() => () => ctrl.current?.abort(), [file])

  const launch = useCallback((step: Step) => {
    ctrl.current?.abort()
    const stop = new AbortController()
    ctrl.current = stop
    last.current = step
    const on = live.current.doc?.bytes ?? null
    const alive = () => !stop.signal.aborted
    const run: Run = {
      doc: () => live.current.doc, saved: () => live.current.saved ?? {}, ready: () => savedRead(stop.signal),
      signal: stop.signal, session, tally,
      // Answers carry the PDF they were made for, so they never land in one opened since; Undo can take them back.
      dispatch: a => { if (alive()) live.current.dispatch(a.type === 'fillSure' || a.type === 'suggest' ? { ...a, file: on ?? undefined, byFill: true } : a) },
      show: s => { if (alive()) setHeld({ file: on, step: s }) },
      say: n => { if (alive()) live.current.say(n) },
      openPanel: p => { if (alive()) live.current.panels.show(p) },
      closeFill: () => { if (alive() && live.current.panels.panel?.id === 'fill') live.current.panels.close(false) },
      retry: () => launch(step),
      needCode: () => { run.show({ step: 'code' }); run.openPanel({ id: 'fill', step: 'code' }) },
      undo: () => undo.current(),
    }
    void step(run)
  }, [live, savedRead])

  const state = held.file !== null && held.file === file ? held.step : IDLE
  return { state, launch, last, live, session, undo, canUndo }
}

/** Undo for the last Fill: stops the run and drops its questions, then takes back what it wrote. */
function useUndo(runner: ReturnType<typeof useRunner>, dropProgress: () => void) {
  const { launch, live, undo } = runner
  const run = useCallback(() => {
    if (!canUndoFill(live.current.lastFill)) return
    launch(r => { r.show({ step: 'idle', undone: true }); r.closeFill() })
    dropProgress()
    live.current.dispatch({ type: 'undoFill' })
    live.current.say({ text: UNDONE, tone: 'success' })
  }, [launch, live, dropProgress])
  useLayoutEffect(() => { undo.current = run })
  return run
}

/** One Fill for the open PDF: kept while panels open and close, cancelled when the PDF closes or changes. */
export function useFill(): FillSession {
  const runner = useRunner()
  const { state, launch, last, live, session, canUndo } = runner
  const { progress, updateProgress, dropProgress } = useProgress()
  const undo = useUndo(runner, dropProgress)
  const busy = state.step === 'working' || (state.step === 'asking' && !!state.busy)

  const start = useCallback(() => {
    if (busy) return
    live.current.dispatch({ type: 'fillBegin' })
    launch(r => {
      const doc = live.current.doc
      const sources = [...new Set((doc?.pages ?? []).map(p => p.source))]
      return firstRound(r, live.current.pdf, sources, doc?.bytes ?? null)
    })
  }, [busy, launch, live])

  const remember = useCallback((marks: BoxMarks) => {
    const s = session.current
    const questions = state.step === 'asking' ? state.questions : []
    rememberBoxes(marks, questions, s.fields, live.current.doc?.pages ?? []).forEach(live.current.dispatch)
    marks.later.forEach(f => s.later.add(f))
  }, [state, live, session])

  /** Sends her replies for another round; with `last`, the round's answers are written in and Fill ends. */
  const send = useCallback((replies: Reply[], marks: BoxMarks, last: boolean) => {
    remember(marks)
    if (!replies.length) return launch(endRun)
    const questions = state.step === 'asking' ? state.questions : []
    const saving = saveReplies(replies, session.current)
    launch(async r => {
      r.show({ step: 'asking', questions, busy: true })
      await saving
      await aiRound(r, last ? undefined : questions, last)
    })
  }, [remember, launch, state, session])
  const next = useCallback((replies: Reply[], marks: BoxMarks) => send(replies, marks, false), [send])

  const saveAnswer = useCallback((question: string, answer: string) =>
    void keepFacts([{ question, answer, save: true }], session.current), [session])
  const finish = useCallback((marks: BoxMarks, replies: Reply[] = []) => send(replies, marks, true), [send])
  const codeSaved = useCallback(() => { live.current.panels.show({ id: 'fill' }); launch(last.current) }, [launch, last, live])
  const codeCancelled = useCallback(() => {
    live.current.panels.close()
    launch(r => { r.tally.current.noAi = true; endRun(r) })
  }, [launch, live])
  const fields = useCallback(() => session.current.fields, [session])

  return useMemo(() => ({ state, busy, start, next, saveAnswer, finish, canUndo, undo, codeSaved, codeCancelled, fields, progress, updateProgress }),
    [state, busy, start, next, saveAnswer, finish, canUndo, undo, codeSaved, codeCancelled, fields, progress, updateProgress])
}
