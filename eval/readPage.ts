// Real-AI check of POST /v1/read-page on public blank forms drawn as straightened pages (never personal photos).
// Usage: npx tsx eval/readPage.ts --budget 0.30 [--only case:page,…]   (--dry: draw the pages and count lines, no AI call)
// Each page is drawn with pdftoppm: 2000 px long for the line finder (like the app's straightened page) and a
// 1400 px JPEG with the line numbers on it for the AI (like the app sends; needs macOS sips for the JPEG).
// The request is built with the worker's own prompt code.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { crc32, deflateSync } from 'node:zlib'
import { READ_PAGE_SCHEMA, READ_PAGE_SYSTEM, readPageContent, readPageReply } from '../server/src/readPagePrompt'
import { findPhotoLines } from '../src/features/photo/lineFinder'
import { markLines } from '../src/features/photo/read/markLines'
import { readRequestLines } from '../src/shared/photoRead'
import { makeClient } from './lib/call'
import { Budget, callCost, worstCaseCost } from './lib/cost'

/** A page's reply is small (about 1,500 tokens for 42 lines); with this ceiling one call costs at most about $0.07. */
const REPLY_LIMIT = 6000
/** A full-page picture is at most about 2,500 tokens: counted as 7,500 characters in the worst case. */
const IMAGE_CHARS = 7500
const PAGES = [
  { case: 'rental-modoc-ha', page: 2 },
  { case: 'wi-fa4134v-mediation', page: 1 },
  { case: 'wi-fa4134v-mediation', page: 2 },
  // Signing lines with a split date, and a court header with parts others fill in (attorney, judicial officer).
  { case: 'rental-modoc-ha', page: 12 },
  { case: 'ca-mc040-change-address', page: 1 },
]

/** Pixels as a PNG file (8-bit RGB), with node's zlib only. */
function png(rgb: Uint8Array, w: number, h: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), data])))
    return Buffer.concat([len, Buffer.from(type), data, crc])
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2
  const rows = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) rows.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

/** A binary PPM/PGM: size, then the pixels. */
function readPnm(file: string) {
  const raw = readFileSync(file)
  const [, w, h] = /^P[56]\s+(\d+)\s+(\d+)\s+255\s/.exec(raw.subarray(0, 40).toString('latin1'))!.map(Number)
  const channels = raw[1] === 0x36 ? 3 : 1
  return { w, h, pixels: new Uint8Array(raw.subarray(raw.length - w * h * channels)) }
}

/**
 * One page drawn by pdftoppm: grey pixels at 2000 px for the line finder, and the 1400 px JPEG the AI sees with
 * each line's number written on it (markLines, as the app does), as base64.
 */
function drawPage(pdf: string, page: number) {
  const dir = mkdtempSync(join(tmpdir(), 'read-page-'))
  const at = (args: string[], out: string) => execFileSync('pdftoppm', ['-f', `${page}`, '-l', `${page}`, '-singlefile', ...args, pdf, join(dir, out)])
  at(['-gray', '-scale-to', '2000'], 'grey')
  at(['-scale-to', '1400'], 'page')
  const grey = readPnm(join(dir, 'grey.pgm'))
  const lines = readRequestLines(findPhotoLines(grey.pixels, grey.w, grey.h))
  const page1400 = readPnm(join(dir, 'page.ppm'))
  markLines({ data: page1400.pixels, width: page1400.w, height: page1400.h }, lines, 3)
  writeFileSync(join(dir, 'page.png'), png(page1400.pixels, page1400.w, page1400.h))
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', join(dir, 'page.png'), '--out', join(dir, 'page.jpg')], { stdio: 'ignore' })
  return { lines, file: join(dir, 'page.jpg'), jpeg: readFileSync(join(dir, 'page.jpg')).toString('base64') }
}

async function readOne(client: ReturnType<typeof makeClient>, budget: Budget, c: (typeof PAGES)[number]) {
  const label = `${c.case} p${c.page}`
  const { lines, jpeg } = drawPage(new URL(`./cases/${c.case}/form.pdf`, import.meta.url).pathname, c.page)
  const body = { image: jpeg, lines }
  const content = readPageContent(body)
  const chars = READ_PAGE_SYSTEM.length + JSON.stringify(content.filter(b => b.type === 'text')).length + IMAGE_CHARS
  if (!budget.allows(worstCaseCost('sonnet', chars, REPLY_LIMIT))) return { label, skipped: true }
  const msg = await client.messages.create({
    model: 'claude-sonnet-5-5', max_tokens: REPLY_LIMIT, system: READ_PAGE_SYSTEM,
    messages: [{ role: 'user', content: content as never }],
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: READ_PAGE_SCHEMA } },
  })
  const u = msg.usage
  const cost = callCost('sonnet', { input: u.input_tokens, output: u.output_tokens, cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0 })
  budget.spend(cost)
  const text = msg.content.find(b => b.type === 'text')
  const reply = readPageReply(text?.type === 'text' ? JSON.parse(text.text) : {}, body)
  return { label, cost, stop: msg.stop_reason, sent: body.lines, ...reply, summary: summarize(body.lines.length, reply) }
}

function summarize(asked: number, r: ReturnType<typeof readPageReply>) {
  const count = (f: (l: (typeof r.lines)[number]) => boolean) => r.lines.filter(f).length
  return {
    asked, answered: r.lines.length, labelled: count(l => !!l.label), other: count(l => l.whose === 'other'),
    signature: count(l => l.kind === 'signature'), date: count(l => l.kind === 'date'), boxes: r.boxes.length,
  }
}

const { values: args } = parseArgs({ options: { budget: { type: 'string', default: '0.30' }, dry: { type: 'boolean', default: false }, only: { type: 'string' } } })
// --only rental-modoc-ha:12,ca-mc040-change-address:1 runs just those pages.
const wanted = args.only?.split(',')
const pages = PAGES.filter(c => !wanted || wanted.includes(`${c.case}:${c.page}`))
if (args.dry) {
  // No AI call: how many lines each page sends, and the marked page to look at.
  for (const c of pages) {
    const { lines, file } = drawPage(new URL(`./cases/${c.case}/form.pdf`, import.meta.url).pathname, c.page)
    console.log(`${c.case} p${c.page}: ${lines.length} lines, marked page ${file}`)
  }
  process.exit(0)
}
const budget = new Budget(Number(args.budget))
if (!(budget.cap > 0)) throw new Error('--budget must be a positive number of dollars')
const client = makeClient()
const runs = []
for (const c of pages) {
  const run = await readOne(client, budget, c)
  runs.push(run)
  console.log(`[$${budget.spent.toFixed(4)} / $${budget.cap.toFixed(2)}] ${run.label}`, 'summary' in run ? JSON.stringify(run.summary) : 'skipped')
  if ('lines' in run) for (const l of run.lines) console.log(`  ${l.id.padStart(2)} ${l.kind.padEnd(9)} ${l.whose.padEnd(5)} ${l.label}${l.section ? `  [${l.section}]` : ''}`)
  if ('boxes' in run) for (const b of run.boxes) console.log(`  box ${b.whose.padEnd(5)} ${b.label}`)
}
console.log(`spent $${budget.spent.toFixed(4)}`)
await mkdir(new URL('./results/', import.meta.url), { recursive: true })
await writeFile(new URL(`./results/read-page-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url), JSON.stringify(runs, null, 1))
