import type { FieldValues } from '../../src/shared/types'
import type { AnswerKey, Score } from './score'
import { fairScore, sumScores } from './score'
import type { Variant, VariantRun } from './variants'

export interface Row {
  caseId: string
  title: string
  boxes: number
  variant: Variant
  run: VariantRun
  score: Score
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`
const usd = (x: number) => `$${x.toFixed(4)}`
const cell = (v: unknown) => (v === undefined ? '(blank)' : JSON.stringify(v)).replace(/\|/g, '\\|')

type Keys = Record<string, AnswerKey>

const fairOf = (r: Row, keys: Keys) => fairScore(keys[r.caseId], r.score)

function caseTable(rows: Row[], keys: Keys): string[] {
  const out = [
    '| Case | Variant | Accuracy | Correct/keyed | Wrong | Missed | Invented | OK blank | Fair accuracy | Cost | Seconds | Note |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const r of rows) {
    const s = r.score
    const note = r.run.skipped ? 'SKIPPED (budget)' : (r.run.error ?? '')
    out.push(`| ${r.caseId} | ${r.variant} | ${pct(s.accuracy)} | ${s.correct}/${s.keyed} | ${s.wrong} | ${s.missed} | ${s.invented} | ${s.okBlank} | ${pct(fairOf(r, keys).accuracy)} | ${usd(r.run.cost)} | ${r.run.seconds.toFixed(1)} | ${note} |`)
  }
  return out
}

function totalsTable(rows: Row[], keys: Keys): string[] {
  const out = [
    '| Variant | Forms | Accuracy | Wrong | Missed | Invented | Fair accuracy | Fair invented | Total cost | Cost per form | Avg seconds |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  const variants = [...new Set(rows.map(r => r.variant))]
  for (const v of variants) {
    const done = rows.filter(r => r.variant === v && !r.run.skipped)
    if (!done.length) continue
    const s = sumScores(done.map(r => r.score))
    const f = sumScores(done.map(r => fairOf(r, keys)))
    const cost = done.reduce((a, r) => a + r.run.cost, 0)
    const secs = done.reduce((a, r) => a + r.run.seconds, 0)
    out.push(`| ${v} | ${done.length} | ${pct(s.accuracy)} | ${s.wrong} | ${s.missed} | ${s.invented} | ${pct(f.accuracy)} | ${f.invented} | ${usd(cost)} | ${usd(cost / done.length)} | ${(secs / done.length).toFixed(1)} |`)
  }
  return out
}

function mistakes(rows: Row[], keys: Keys): string[] {
  const out: string[] = []
  for (const r of rows) {
    const bad = Object.entries(r.score.perField).filter(([, o]) => o === 'wrong' || o === 'invented' || o === 'missed')
    if (!bad.length) continue
    out.push(`- **${r.caseId} / ${r.variant}**`)
    const values: FieldValues = r.run.values
    for (const [name, o] of bad) {
      const k = keys[r.caseId][name]
      const want = typeof k === 'object' ? k.value : k
      const bug = typeof k === 'object' && k.labelBug ? ` (app label bug: ${k.labelBug})` : ''
      out.push(`  - ${o}: \`${name}\` key ${cell(want)}, got ${cell(values[name])}${bug}`)
    }
  }
  return out.length ? out : ['None.']
}

/** The readable results page. */
export function renderReport(rows: Row[], keys: Keys, meta: { started: string; budget: number; spent: number }): string {
  return [
    `# AI fill eval: ${meta.started}`,
    '',
    `Budget $${meta.budget.toFixed(2)}, spent ${usd(meta.spent)}. Accuracy = correct / boxes where the key has a value. Invented = filled a box the key says stays blank (worse than missing). Fair = the same score leaving out boxes whose app label is wrong, missing or spurious (key entries marked labelBug): roughly what the model would get once the app's labels are fixed.`,
    '',
    '## Totals',
    '',
    ...totalsTable(rows, keys),
    '',
    '## Per case',
    '',
    ...caseTable(rows, keys),
    '',
    '## Mistakes',
    '',
    ...mistakes(rows, keys),
    '',
  ].join('\n')
}
