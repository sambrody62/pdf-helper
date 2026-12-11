import type { FieldValues } from '../../src/shared/types'
import { sameAnswer } from './normalize'

/** One answer-key entry: the right value, or the value plus other accepted spellings. "" / false = stays blank. */
export type KeyEntry = string | boolean | { value: string | boolean; accept?: string[] }
export type AnswerKey = Record<string, KeyEntry>

export type Outcome = 'correct' | 'wrong' | 'missed' | 'invented' | 'ok-blank'

export interface Score {
  /** Boxes where the key has a value. */
  keyed: number
  correct: number
  wrong: number
  missed: number
  invented: number
  okBlank: number
  /** correct / keyed. */
  accuracy: number
  perField: Record<string, Outcome>
}

const isBlank = (v: string | boolean | undefined) => v === undefined || v === false || (typeof v === 'string' && !v.trim())

export function scoreField(key: KeyEntry | undefined, got: string | boolean | undefined): Outcome {
  const entry = typeof key === 'object' ? key : { value: key ?? '', accept: [] }
  if (isBlank(entry.value)) return isBlank(got) ? 'ok-blank' : 'invented'
  if (isBlank(got)) return 'missed'
  const options = [entry.value, ...(entry.accept ?? [])]
  return options.some(o => sameAnswer(o, got!)) ? 'correct' : 'wrong'
}

function tally(perField: Record<string, Outcome>): Score {
  const n = (o: Outcome) => Object.values(perField).filter(x => x === o).length
  const s = { correct: n('correct'), wrong: n('wrong'), missed: n('missed'), invented: n('invented'), okBlank: n('ok-blank') }
  const keyed = s.correct + s.wrong + s.missed
  return { ...s, keyed, accuracy: keyed ? s.correct / keyed : 1, perField }
}

/** Score every box in the key, plus any answer to a box the key doesn't list (counted as invented). */
export function scoreCase(key: AnswerKey, values: FieldValues): Score {
  const names = new Set([...Object.keys(key), ...Object.keys(values)])
  const perField: Record<string, Outcome> = {}
  for (const name of names) perField[name] = scoreField(key[name], values[name])
  return tally(perField)
}

/** Add several scores together (perField is left empty). */
export function sumScores(scores: Score[]): Score {
  const t = tally({})
  for (const s of scores) {
    t.correct += s.correct
    t.wrong += s.wrong
    t.missed += s.missed
    t.invented += s.invented
    t.okBlank += s.okBlank
    t.keyed += s.keyed
  }
  t.accuracy = t.keyed ? t.correct / t.keyed : 1
  return t
}
