// Score a saved run again against the current answer keys, with no API calls.
// Usage: npx tsx eval/rescore.ts eval/results/<timestamp>.json
import { readFile, writeFile } from 'node:fs/promises'
import { loadCases } from './lib/cases'
import { renderReport, type Row } from './lib/report'
import { scoreCase } from './lib/score'

const path = process.argv[2]
if (!path) {
  console.error('Usage: npx tsx eval/rescore.ts eval/results/<timestamp>.json')
  process.exit(1)
}

const saved = JSON.parse(await readFile(path, 'utf8')) as { started: string; budget: number; spent: number; rows: Row[] }
const cases = await loadCases([...new Set(saved.rows.map(r => r.caseId))].join(','))
const keys = Object.fromEntries(cases.map(c => [c.id, c.key]))
const rows = saved.rows.map(r => ({ ...r, score: scoreCase(keys[r.caseId], r.run.values) }))

await writeFile(path, JSON.stringify({ ...saved, rows }, null, 1))
await writeFile(new URL('./results/latest.md', import.meta.url), renderReport(rows, keys, saved))
console.log(`Rescored ${rows.length} runs from ${path}. Wrote eval/results/latest.md`)
