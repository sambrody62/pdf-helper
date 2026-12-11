// Score "Fill my details" (no AI, no API) against the eval cases.
// Usage: npx tsx eval/details.ts [--cases all] [--show]
//   --show prints every wrong, invented and missed box.
// Each case's free-form `details` are mapped to the app's "My details" parts (eval/lib/personFromCase.ts).
// "Missed" is expected for facts only found in the case's documents (employer, case number…).
import { parseArgs } from 'node:util'
import { matchDetails } from '../src/shared/matchDetails'
import { loadCases } from './lib/cases'
import { listFields } from './lib/fields'
import { personFromCase } from './lib/personFromCase'
import { scoreCase, sumScores, type Score } from './lib/score'

const { values: args } = parseArgs({
  options: { cases: { type: 'string', default: 'all' }, show: { type: 'boolean', default: false } },
})

const rows: { id: string; boxes: number; score: Score; today: number }[] = []
for (const c of await loadCases(args.cases!)) {
  const fields = await listFields(c.pdfPath)
  const { proposals } = matchDetails(fields, personFromCase(c.details))
  const values = Object.fromEntries(proposals.map(p => [p.name, p.value]))
  const score = scoreCase(c.key, values)
  const label = (name: string) => fields.find(f => f.name === name)?.label ?? name
  const todayBoxes = new Set(proposals.filter(p => p.confidence === 'check' && /^\d\d\/\d\d\/\d{4}$/.test(p.value) && /date/i.test(label(p.name)) && !/birth/i.test(label(p.name))).map(p => p.name))
  const today = Object.entries(score.perField).filter(([n, o]) => o === 'invented' && todayBoxes.has(n)).length
  rows.push({ id: c.id, boxes: fields.filter(f => !f.readOnly).length, score, today })
  if (args.show) {
    for (const [name, o] of Object.entries(score.perField)) {
      if (o === 'wrong' || o === 'invented' || o === 'missed') console.log(`  ${c.id} ${o}: "${label(name)}" got ${JSON.stringify(values[name] ?? '')}`)
    }
  }
}

const line = (id: string, boxes: number | string, s: Score, today: number) =>
  `| ${id} | ${boxes} | ${s.correct} | ${s.wrong} | ${s.invented}${today ? ` (${today} today's date)` : ''} | ${s.missed} |`
console.log('| Case | Boxes | Correct | Wrong | Invented | Missed |')
console.log('|---|---|---|---|---|---|')
for (const r of rows) console.log(line(r.id, r.boxes, r.score, r.today))
console.log(line('**All**', rows.reduce((t, r) => t + r.boxes, 0), sumScores(rows.map(r => r.score)), rows.reduce((t, r) => t + r.today, 0)))
