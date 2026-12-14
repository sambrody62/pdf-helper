import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import type { ServiceAnswer } from '../../shared/aiService'
import { canUndoFill } from '../../shared/fillUndo'
import { newId } from '../../shared/ids'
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
  return { progress, updateProgress }
}

/**
 * The latest of what a run reads after it starts: the open document, its saved answers (null while they
 * load), and the app's wiring. Updated as the screen changes, before any timer or reply can see it.
 */
function useLive() {
  const { state, dispatch, pdf } = useDoc()
  const { say, dismiss } = useNotice()
  const panels = usePanels()
  const saved = useFormValues()
  const now = { doc: state.doc, lastFill: state.lastFill, saved, pdf, dispatch, say, dismiss, panels }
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

/** Which Fill runs belong to (for Undo), and her replies kept from a Fill she undid, for the next one. */
function useFillMemory(file: Uint8Array | null) {
  const id = useRef('')
  const carried = useRef<ServiceAnswer[]>([])
  useLayoutEffect(() => { carried.current = [] }, [file])
  return { id, carried }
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
  const undo = useRef<(id: string) => void>(() => {})
  const memory = useFillMemory(file)
  useLayoutEffect(() => () => ctrl.current?.abort(), [file])

  const launch = useCallback((step: Step) => {
    ctrl.current?.abort()
    const stop = new AbortController()
    ctrl.current = stop
    last.current = step
    const on = live.current.doc?.bytes ?? null
    const fill = memory.id.current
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
      undo: () => { undo.current(fill); focusFillButton() },
      undoable: () => live.current.lastFill?.id === fill,
    }
    void step(run)
  }, [live, savedRead, memory])

  const state = held.file !== null && held.file === file ? held.step : IDLE
  return { state, launch, last, live, session, undo, canUndo, memory }
}

/** After Undo from the message (its button goes away), focus lands on the dock's Fill button. */
function focusFillButton() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-dock="fill"]')?.focus())
}

type Runner = ReturnType<typeof useRunner>

/**
 * Undo for Fill `id` (the last Fill when not given): stops the run and closes its questions, then takes back
 * what it wrote. Does nothing once that Fill is no longer the last one. Her sent replies are kept for the next
 * Fill.
 */
function useUndo({ launch, live, undo, session, memory }: Runner) {
  const run = useCallback((id = live.current.lastFill?.id) => {
    const lastFill = live.current.lastFill
    if (!id || lastFill?.id !== id || !canUndoFill(lastFill)) return
    memory.carried.current = session.current.answers
    launch(r => { r.show({ step: 'idle', undone: true }); r.closeFill() })
    live.current.dispatch({ type: 'undoFill', id })
    live.current.say({ text: UNDONE, tone: 'success' })
  }, [launch, live, session, memory])
  useLayoutEffect(() => { undo.current = run })
  return useCallback(() => run(), [run])
}

/** Fill from the start: the last message goes, a new last Fill begins, and her replies from an undone Fill go again. */
function useStart({ launch, live, memory }: Runner, busy: boolean) {
  return useCallback(() => {
    if (busy) return
    live.current.dismiss()
    memory.id.current = newId()
    live.current.dispatch({ type: 'fillBegin', id: memory.id.current })
    const answers = memory.carried.current
    memory.carried.current = []
    launch(r => {
      const doc = live.current.doc
      const sources = [...new Set((doc?.pages ?? []).map(p => p.source))]
      return firstRound(r, live.current.pdf, sources, doc?.bytes ?? null, answers)
    })
  }, [busy, launch, live, memory])
}

/** Her replies to a round: another round with the AI, or (`last`) the final one, after which Fill ends. */
function useSend({ state, launch, live, session }: Runner) {
  const remember = useCallback((marks: BoxMarks) => {
    const s = session.current
    const questions = state.step === 'asking' ? state.questions : []
    rememberBoxes(marks, questions, s.fields, live.current.doc?.pages ?? []).forEach(live.current.dispatch)
    marks.later.forEach(f => s.later.add(f))
  }, [state, live, session])

  return useCallback((replies: Reply[], marks: BoxMarks, last: boolean) => {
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
}

/** The access code step: saved goes on with the same step; cancelled ends Fill with what her details filled. */
function useCode({ launch, last, live }: Runner) {
  const codeSaved = useCallback(() => { live.current.panels.show({ id: 'fill' }); launch(last.current) }, [launch, last, live])
  const codeCancelled = useCallback(() => {
    live.current.panels.close()
    launch(r => { r.tally.current.noAi = true; endRun(r) })
  }, [launch, live])
  return { codeSaved, codeCancelled }
}

/** One Fill for the open PDF: kept while panels open and close, cancelled when the PDF closes or changes. */
export function useFill(): FillSession {
  const runner = useRunner()
  const { state, session, canUndo } = runner
  const busy = state.step === 'working' || (state.step === 'asking' && !!state.busy)
  const { progress, updateProgress } = useProgress()
  const undo = useUndo(runner)
  const start = useStart(runner, busy)
  const send = useSend(runner)
  const { codeSaved, codeCancelled } = useCode(runner)
  const next = useCallback((replies: Reply[], marks: BoxMarks) => send(replies, marks, false), [send])
  const finish = useCallback((marks: BoxMarks, replies: Reply[] = []) => send(replies, marks, true), [send])
  const saveAnswer = useCallback((question: string, answer: string) =>
    void keepFacts([{ question, answer, save: true }], session.current), [session])
  const fields = useCallback(() => session.current.fields, [session])

  return useMemo(() => ({ state, busy, start, next, saveAnswer, finish, canUndo, undo, codeSaved, codeCancelled, fields, progress, updateProgress }),
    [state, busy, start, next, saveAnswer, finish, canUndo, undo, codeSaved, codeCancelled, fields, progress, updateProgress])
}
