import { useEffect, useMemo, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import { editBox, findBox } from '../../shared/focusBox'
import { useNotice } from '../../shared/notice/NoticeContext'
import { usePanels } from '../../shared/panels/PanelContext'
import type { Questions } from '../../shared/questions/QuestionContext'
import { useFormFields } from '../../shared/useFormFields'
import { EMPTY_DRAFT, LATER, NOT_FOR_ME, boxMarks, isAnswered, toReplies, type Draft } from './drafts'
import type { Question } from './fillClient'
import { allSet, leftForLater, partDone, toCheck } from './fillMessages'
import { boxOf, checksOf, openAsks, reopen, roundOf, type Item } from './questionQueue'
import type { Pick } from './questionParts'
import type { FillSession } from './useFill'

export interface Flow {
  /** What the card shows now; null while a panel is open, Fill is working, or the card is closed. */
  item: Item | null
  questions: Questions
  draftOf: (q: Question) => Draft
  /** Keeps a draft (her typing, a looked-up answer) without answering. */
  keep: (q: Question, d: Draft) => void
  /** Answers the question and goes on; after the round's last one, sends the answers to the AI. */
  answer: (q: Question, d: Draft) => void
  accept: (name: string) => void
  changeIt: (name: string) => void
  leaveCheck: (name: string, pick: Pick) => void
  labelOf: (name: string) => string
  /** The words she sees for a suggestion: "Checked" for a tick box, a choice's words for a dropdown. */
  shownOf: (name: string, value: string | boolean) => string
  /** Words about a question's boxes, sent with a look-up so it knows what is asked. */
  contextOf: (q: Question) => string
}

const NONE: Question[] = []
const SKIPPED: ReadonlySet<string> = new Set()

/** The form's boxes in order, with their words: the paper's own list, then the ones Fill read. */
function useBoxes(fill: FillSession) {
  const form = useFormFields() ?? []
  const ai = fill.fields()
  const order = [...form.map(f => f.name), ...ai.map(f => f.name)]
  const labelOf = (name: string) => form.find(f => f.name === name)?.label || ai.find(f => f.name === name)?.label || name
  const contextOf = (q: Question) => ai.filter(f => q.fields.includes(f.name)).map(f => f.label ?? f.name).join('; ')
  const shownOf = (name: string, value: string | boolean) => {
    if (typeof value === 'boolean') return value ? 'Checked' : 'Not checked'
    const options = [...(form.find(f => f.name === name)?.options ?? []), ...(ai.find(f => f.name === name)?.options ?? [])]
    return options.find(o => o.value === value)?.label ?? value
  }
  return { order, labelOf, contextOf, shownOf }
}

/** The flow's own state: showing or not, the box opened from the paper, checks skipped, questions reopened. */
function useFlowState(step: string) {
  const [on, setOn] = useState(false)
  const [pinned, setPinned] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(SKIPPED)
  const [extra, setExtra] = useState<{ key: string; list: Question[] }>({ key: '', list: [] })
  const shown = useRef(false)
  // A new Fill starts the cards again from the top.
  useEffect(() => {
    if (step !== 'working') return
    setOn(true)
    setPinned(null)
    setSkipped(SKIPPED)
    shown.current = false
  }, [step])
  return { on, setOn, pinned, setPinned, skipped, setSkipped, extra, setExtra, shown }
}

/** Says "Part 1 done." when the card moves on to a later part of the same round. */
function usePartDone(item: Item | null, key: string) {
  const { say } = useNotice()
  const last = useRef<{ key: string; at: number } | null>(null)
  const part = item?.kind === 'ask' ? item.part : null
  useEffect(() => {
    if (part === null) return
    const was = last.current
    if (was && was.key === key && part > was.at) say({ text: partDone(was.at + 1), tone: 'info' })
    last.current = { key, at: part }
  }, [part, key, say])
}

/** Stable `open` and `close` for the shared context, running the latest versions. */
function useQuestionsValue(item: Item | null, open: Questions['open'], close: Questions['close']): Questions {
  const latest = useRef({ open, close })
  useEffect(() => { latest.current = { open, close } })
  const active = boxOf(item)
  const showing = item !== null
  return useMemo(() => ({
    active, showing, open: (n?: string) => latest.current.open(n), close: (r?: boolean) => latest.current.close(r),
  }), [active, showing])
}

type State = ReturnType<typeof useFlowState>
type Boxes = ReturnType<typeof useBoxes>

/** What is waiting (checks first, then this round's open questions) and what the card shows now. */
function useQueue(fill: FillSession, s: State, boxes: Boxes) {
  const { panel } = usePanels()
  const doc = useDoc().state.doc
  const status = doc?.status ?? {}
  const round = fill.state.step === 'asking' ? fill.state.questions : NONE
  const key = roundOf(round)
  const all = [...round, ...(s.extra.key === key ? s.extra.list : [])]
  const { drafts } = fill.progress(key)
  const asks = openAsks(all, fill.fields(), drafts)
  const isCheck = (n: string) => status[n]?.kind === 'review'
  const checks = checksOf(status, boxes.order).filter(n => !s.skipped.has(n))
  const pinnedItem: Item | null = !s.pinned ? null
    : isCheck(s.pinned) ? { kind: 'check', name: s.pinned } : asks.find(a => a.question.fields.includes(s.pinned!)) ?? null
  const next: Item | null = checks.length ? { kind: 'check', name: checks[0] } : asks[0] ?? null
  const held = !doc || !!panel || fill.busy || fill.state.step === 'working' || fill.state.step === 'code'
  const item = held ? null : pinnedItem ?? (s.on ? next : null)
  const done = s.on && !held && !next && !pinnedItem && fill.state.step === 'idle'
  return { round, key, all, drafts, asks, isCheck, item, done }
}

/** Once Fill is done and nothing is left to show, says how it ended, unless a warning is still up. */
function useDoneMessage(done: boolean, s: State, boxes: Boxes) {
  const { notice, say } = useNotice()
  const doc = useDoc().state.doc
  useEffect(() => {
    if (!done) return
    s.setOn(false)
    if (!s.shown.current || notice?.tone === 'warning' || notice?.tone === 'error') return
    const later = doc?.laterFields.length ?? 0
    const waiting = checksOf(doc?.status ?? {}, boxes.order).length
    const signed = !!doc?.overlays.some(o => o.kind === 'signature')
    say(later ? { text: leftForLater(later), tone: 'info' } : waiting ? { text: toCheck(waiting), tone: 'info' } : { text: allSet(signed), tone: 'success' })
  })
}

type Queue = ReturnType<typeof useQueue>

/** What her taps on the card do. After the round's last answer, the answers go to the AI. */
function useAnswers(fill: FillSession, s: State, queue: Queue, laterAsked: Map<string, Question>) {
  const { dispatch } = useDoc()
  const { key, drafts, all, round } = queue
  const moveOn = () => { s.shown.current = true; s.setPinned(null) }
  const keep = (q: Question, d: Draft) => fill.updateProgress(key, p => ({ ...p, drafts: { ...p.drafts, [q.id]: d } }))
  const answer = (q: Question, d: Draft) => {
    const after = { ...drafts, [q.id]: d }
    keep(q, d)
    if (d.pick === LATER) {
      dispatch({ type: 'markLater', names: q.fields })
      q.fields.forEach(f => laterAsked.set(f, q))
    }
    moveOn()
    if (!all.every(x => isAnswered(after[x.id]))) return
    const replies = toReplies(all, after)
    if (round.length || replies.length) fill.next(replies, boxMarks(all, after))
  }
  const leaveCheck = (name: string, pick: Pick) => {
    if (pick === LATER) dispatch({ type: 'markLater', names: [name] })
    if (pick === NOT_FOR_ME) dispatch({ type: 'dismiss', name })
    s.setSkipped(was => new Set(was).add(name))
    moveOn()
  }
  const accept = (name: string) => { dispatch({ type: 'accept', name }); moveOn() }
  const changeIt = (name: string) => { s.setPinned(name); editBox(name) }
  const draftOf = (q: Question) => drafts[q.id] ?? EMPTY_DRAFT
  return { keep, answer, leaveCheck, accept, changeIt, draftOf }
}

/**
 * One question or check at a time beside its box: answers to check first, then the AI's questions part by part.
 * After the round's last question her answers go back to the AI. It holds back while a panel is open or Fill
 * is working, and Escape (the `question` layer) closes the card back to its box.
 */
export function useQuestionFlow(fill: FillSession): Flow {
  const boxes = useBoxes(fill)
  const s = useFlowState(fill.state.step)
  const laterAsked = useRef(new Map<string, Question>())
  const queue = useQueue(fill, s, boxes)
  const { item, key, asks, isCheck } = queue

  const close = (returnFocus = true) => {
    const box = boxOf(item)
    s.setOn(false)
    s.setPinned(null)
    if (returnFocus && box) findBox(box)?.focus()
  }
  const open = (name?: string) => {
    if (!name) return s.setOn(true)
    const q = laterAsked.current.get(name)
    if (q && !isCheck(name) && !asks.some(a => a.question.fields.includes(name))) {
      s.setExtra(e => ({ key, list: [...(e.key === key ? e.list : []), reopen(q)] }))
    }
    s.setPinned(name)
  }
  const questions = useQuestionsValue(item, open, close)
  useEscapeLayer('question', item !== null, () => close())
  usePartDone(item, key)
  useDoneMessage(queue.done, s, boxes)
  const answers = useAnswers(fill, s, queue, laterAsked.current)
  return { item, questions, ...answers, labelOf: boxes.labelOf, shownOf: boxes.shownOf, contextOf: boxes.contextOf }
}
