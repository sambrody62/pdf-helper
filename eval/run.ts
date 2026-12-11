// Run AI fill against the eval cases and score it.
// Usage: npx tsx eval/run.ts --models haiku,sonnet,cascade,service --cases all --budget 3 [--no-low]
//   service = the hosted service prompt (server/src/fill.ts) on Sonnet, with each case paper sent as one fact.
//   After the main variants, haiku-low and sonnet-low run too if the budget allows (--no-low skips them).
import { mkdir, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import type { AiField } from '../src/features/ai/describeFields'
import { makeClient } from './lib/call'
import { loadCases, type EvalCase } from './lib/cases'
import { Budget } from './lib/cost'
import { listFields } from './lib/fields'
import { renderReport, type Row } from './lib/report'
import { scoreCase } from './lib/score'
import { LOW_VARIANTS, MAIN_VARIANTS, runVariant, type RunContext, type Variant } from './lib/variants'

const { values: args } = parseArgs({
  options: {
    models: { type: 'string', default: 'haiku,sonnet,cascade' },
    cases: { type: 'string', default: 'all' },
    budget: { type: 'string', default: '3' },
    'no-low': { type: 'boolean', default: false },
  },
})

const main = args.models!.split(',').map(s => s.trim()) as Variant[]
for (const v of main) if (!(MAIN_VARIANTS as readonly string[]).includes(v)) throw new Error(`unknown model "${v}"`)
const low = args['no-low'] ? [] : LOW_VARIANTS.filter(v => main.includes(v.replace('-low', '') as Variant))
const started = new Date().toISOString()
const budget = new Budget(Number(args.budget))
if (!(budget.cap > 0)) throw new Error('--budget must be a positive number of dollars')

const cases = await loadCases(args.cases!)
const fieldsOf = new Map<string, AiField[]>()
for (const c of cases) {
  const fields = await listFields(c.pdfPath)
  const missing = fields.filter(f => !f.readOnly && !(f.name in c.key)).map(f => f.name)
  if (missing.length) console.warn(`! ${c.id}: key has no entry for ${missing.length} boxes (scored as blank): ${missing.slice(0, 5).join(', ')}`)
  fieldsOf.set(c.id, fields)
}

const ctx: RunContext = { client: makeClient(), budget, haikuRuns: new Map() }
const rows: Row[] = []

async function runOne(v: Variant, c: EvalCase) {
  const fields = fieldsOf.get(c.id)!
  const run = await runVariant(ctx, v, c, fields)
  const score = scoreCase(c.key, run.values)
  rows.push({ caseId: c.id, title: c.title, boxes: fields.filter(f => !f.readOnly).length, variant: v, run, score })
  const status = run.skipped ? 'SKIPPED (budget)' : `${score.correct}/${score.keyed} correct, ${score.wrong} wrong, ${score.missed} missed, ${score.invented} invented`
  console.log(`[$${budget.spent.toFixed(4)} / $${budget.cap.toFixed(2)}] ${c.id} ${v}: ${status}  $${run.cost.toFixed(4)} ${run.seconds.toFixed(1)}s${run.error && !run.skipped ? `  (${run.error})` : ''}`)
}

// Main variants first, every case; the low-effort variants only with what budget is left.
for (const v of [...main, ...low]) for (const c of cases) await runOne(v, c)

const outDir = new URL('./results/', import.meta.url)
await mkdir(outDir, { recursive: true })
const keys = Object.fromEntries(cases.map(c => [c.id, c.key]))
const stamp = started.replace(/[:.]/g, '-')
await writeFile(new URL(`${stamp}.json`, outDir), JSON.stringify({ started, budget: budget.cap, spent: budget.spent, rows }, null, 1))
await writeFile(new URL('latest.md', outDir), renderReport(rows, keys, { started, budget: budget.cap, spent: budget.spent }))
console.log(`\nSpent $${budget.spent.toFixed(4)} of $${budget.cap.toFixed(2)}. Wrote eval/results/latest.md and eval/results/${stamp}.json`)
