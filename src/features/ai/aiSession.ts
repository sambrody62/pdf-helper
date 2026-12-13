import type { ServiceAnswer, ServiceExcerpt } from '../../shared/aiService'
import { YOU_TOLD_US, addFacts, factsForAi, listFacts, type Fact } from '../../shared/factStore'
import { instructionsFor, type InstructionPassage } from '../../shared/formNotes'
import { loadPaperPages } from '../../shared/paperPages'
import { selectExcerpts, type SearchPage } from '../../shared/paperSearch'
import { othersBoxes } from '../../shared/matchDetails'
import { loadDetails } from '../../shared/myDetails'
import { detailsForService, hideInFields, hideNumbers } from '../../shared/privateNumbers'
import type { AiField } from './describeFields'
import { askForFill, type Question } from './fillClient'
import { mergeRows, type Suggestion } from './fillRows'
import type { Evidence } from './sureRule'

export type { Suggestion } from './fillRows'

/** One answer from the questions; `save` keeps it as a fact for next time. */
export interface Reply extends ServiceAnswer { save: boolean }

/** What one fill keeps between its rounds with the AI. */
export interface Session {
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

export const emptySession = (fields: AiField[] = []): Session =>
  ({ fields, facts: [], answers: [], instructions: [], pages: [], asked: [], excerpts: [], later: new Set() })

const listFactsSafe = () => listFacts().catch((): Fact[] => [])
// Missing instructions or papers never stop a fill; it just has less to go on.
const instructionsSafe = (bytes: Uint8Array | null) => (bytes ? instructionsFor(bytes).catch((): InstructionPassage[] => []) : [])
const pagesSafe = () => loadPaperPages().catch((): SearchPage[] => [])

export async function newSession(fields: AiField[], bytes: Uint8Array | null): Promise<Session> {
  const [facts, instructions, pages] = await Promise.all([listFactsSafe(), instructionsSafe(bytes), pagesSafe()])
  return { ...emptySession(fields), facts, instructions, pages }
}

/**
 * Her answers go into the session (once: sending again after a failed round adds nothing new); the ones she
 * ticked to keep are saved as facts for next time.
 */
export async function saveReplies(replies: Reply[], s: Session) {
  const had = (r: Reply) => s.answers.some(a => a.question === r.question && a.answer === r.answer)
  s.answers = [...s.answers, ...replies.filter(r => !had(r)).map(({ question, answer }) => ({ question, answer }))]
  await keepFacts(replies, s)
}

/** The replies marked `save` become facts for next time, on this device. */
export async function keepFacts(replies: Reply[], s: Session) {
  const fresh = replies.filter(x => x.save)
    .map(r => ({ docId: null, text: `${r.question} ${r.answer}`, source: YOU_TOLD_US, edited: false }))
  if (!fresh.length) return
  const saved = await addFacts(fresh).catch((): Fact[] => [])
  s.facts = [...s.facts, ...saved]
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

/** One round with the AI: its answers and its next questions. Throws AiServiceError (see plainError). */
export async function askRound(s: Session, signal: AbortSignal): Promise<{ rows: Suggestion[]; questions: Question[] }> {
  const result = await askForFill(request(s), signal)
  const rows = mergeRows([], result, s.fields, { facts: s.facts, excerpts: s.excerpts, instructions: s.instructions })
  const questions = result.questions.filter(notLater(s))
  s.asked = [...new Set([...s.asked, ...questions.map(q => q.text)])]
  return { rows, questions }
}

/** Her own data the AI's answers are checked against, as the AI saw it (private numbers as placeholders). */
export function evidenceOf(s: Session): Evidence {
  const d = loadDetails()
  const stored = Object.entries(d).filter(([k]) => !['ssn', 'ein', 'licenseNumber'].includes(k)).map(([, v]) => v)
  return {
    details: [...stored, ...Object.values(detailsForService(d))].filter(v => v.trim()),
    replies: s.answers.map(a => hideNumbers(a.answer, d)),
    told: s.facts.filter(f => f.source === YOU_TOLD_US).map(f => hideNumbers(f.text, d)),
    papers: [
      ...s.excerpts.map(x => ({ title: x.source, page: x.page, text: x.text })),
      ...s.pages.map(p => ({ title: p.title, page: p.page, text: hideNumbers(p.text, d) })),
    ],
    theirs: othersBoxes(s.fields),
  }
}
