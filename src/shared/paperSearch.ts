// Search her saved papers on this device. Pure: no storage, no network.
// Used by "Search your papers" (My documents) and by AI fill to pick short passages to send.

export interface SearchPage { title: string; page: number; text: string; docId?: string }

export interface Passage {
  title: string
  page: number
  docId?: string
  text: string
  /** Where the searched words are in `text`, as [start, end) offsets. */
  marks: [number, number][]
  score: number
}

/** A passage for the AI service (/v1/fill `excerpts`). `id` can come back as a box's source. */
export interface Excerpt { id: string; text: string; source: string; page?: number }

const PASSAGE = 600
const STEP = 300
const EXCERPT_MAX = 800

const STOP = new Set(('a an and are as at be by do does for from has have if in is it its me my no not of on or our '
  + 'per she so than that the their them they this to was we were will with you your').split(' '))

/** A word folded so "Dates" and "date", "living" and "lives" match. */
export function stem(word: string): string {
  let w = word.toLowerCase().replace(/['’]s$/, '')
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3)
  else if (w.length > 4 && (w.endsWith('ies') || w.endsWith('ied'))) w = `${w.slice(0, -3)}y`
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2)
  else if (w.length > 5 && w.endsWith('ly')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('es')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1)
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1)
  return w
}

interface Token { stem: string; start: number; end: number }

function tokens(text: string): Token[] {
  const out: Token[] = []
  for (const m of text.matchAll(/[\p{L}\p{N}]+(?:['’]s)?/gu)) {
    if (STOP.has(m[0].toLowerCase())) continue
    out.push({ stem: stem(m[0]), start: m.index, end: m.index + m[0].length })
  }
  return out
}

/** The words that count for searching, folded, without little words like "the". */
export const wordsOf = (text: string): string[] => tokens(text).map(t => t.stem)

interface Chunk { pageIndex: number; start: number; end: number; tokens: Token[] }

/** Overlapping ~600-letter pieces of a page, cut between words. */
function chunksOf(page: SearchPage, pageIndex: number): Chunk[] {
  const all = tokens(page.text)
  const out: Chunk[] = []
  for (let s = 0; s === 0 || s + STEP < page.text.length; s += STEP) {
    let start = s
    if (start > 0) { const gap = page.text.slice(start).search(/\s/); start = gap < 0 ? page.text.length : start + gap + 1 }
    let end = Math.min(page.text.length, s + PASSAGE)
    if (end < page.text.length) { const cut = page.text.lastIndexOf(' ', end); if (cut > start) end = cut }
    out.push({ pageIndex, start, end, tokens: all.filter(t => t.start >= start && t.end <= end) })
  }
  return out
}

/** Pages cut into pieces once, so many searches stay quick. */
interface Index { pages: SearchPage[]; chunks: Chunk[]; pageWords: Set<string>[] }

const indexOf = (pages: SearchPage[]): Index =>
  ({ pages, chunks: pages.flatMap(chunksOf), pageWords: pages.map(p => new Set(wordsOf(p.text))) })

/** How rare each word is across the pages: rare words count more. */
function weights(terms: string[], index: Index): Map<string, number> {
  const n = index.pages.length
  return new Map(terms.map(t => [t, 1 + Math.log((n + 1) / (index.pageWords.filter(w => w.has(t)).length + 1))]))
}

function hasPhrase(chunk: Chunk, terms: string[]): boolean {
  if (terms.length < 2) return false
  return chunk.tokens.some((_, i) => terms.every((t, j) => chunk.tokens[i + j]?.stem === t))
}

/** Score a piece, or 0 when it has too few of the words. */
function scoreOf(chunk: Chunk, terms: string[], weight: Map<string, number>, minWords: number): number {
  const found = new Set(chunk.tokens.filter(t => weight.has(t.stem)).map(t => t.stem))
  if (found.size < minWords) return 0
  const hits = chunk.tokens.filter(t => weight.has(t.stem)).length
  const base = [...found].reduce((sum, t) => sum + weight.get(t)!, 0)
  return base + 0.2 * Math.min(hits - found.size, 5) + (hasPhrase(chunk, terms) ? 3 : 0)
}

const overlaps = (a: Chunk, b: Chunk) => a.pageIndex === b.pageIndex && a.start < b.end && b.start < a.end

function bestChunks(query: string, index: Index, limit: number, strict: boolean): Chunk[] {
  const terms = [...new Set(wordsOf(query))]
  if (!terms.length) return []
  const weight = weights(terms, index)
  const minWords = strict ? Math.max(Math.ceil(terms.length / 2), Math.min(terms.length, 2)) : 1
  const scored = index.chunks.map(c => ({ c, score: scoreOf(c, terms, weight, minWords) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score)
  const out: Chunk[] = []
  for (const { c } of scored) {
    if (out.length >= limit) break
    if (!out.some(o => overlaps(o, c))) out.push(c)
  }
  return out
}

/** Best passages for what she typed, with paper title, page and where the words are. */
export function searchPapers(query: string, pages: SearchPage[], limit = 10): Passage[] {
  const terms = new Set(wordsOf(query))
  const index = indexOf(pages)
  const weight = weights([...terms], index)
  return bestChunks(query, index, limit, false).map(c => {
    const page = pages[c.pageIndex]
    const marks = c.tokens.filter(t => terms.has(t.stem)).map(t => [t.start - c.start, t.end - c.start] as [number, number])
    const score = scoreOf(c, [...terms], weight, 1)
    return { title: page.title, page: page.page, docId: page.docId, text: page.text.slice(c.start, c.end), marks, score }
  })
}

/**
 * Short passages for AI fill: the best ones for each thing the form needs (box labels, sections, questions),
 * taken in turn so every need gets a chance. `hide` hides private numbers before anything leaves the device.
 */
export function selectExcerpts(needs: string[], papers: SearchPage[], hide: (text: string) => string, max = 20): Excerpt[] {
  const keys = new Set<string>()
  // Hidden whole, before cutting: a number split between two passages would not be found.
  const pages = papers.map(p => ({ ...p, text: hide(p.text) }))
  const index = indexOf(pages)
  const lists = needs.filter(n => { const k = wordsOf(n).join(' '); return k && !keys.has(k) && keys.add(k) })
    .map(n => bestChunks(n, index, max, true))
  const chosen: Chunk[] = []
  for (let rank = 0; chosen.length < max && lists.some(l => l.length > rank); rank++) {
    for (const list of lists) {
      const c = list[rank]
      if (c && chosen.length < max && !chosen.some(o => overlaps(o, c))) chosen.push(c)
    }
  }
  return chosen.map((c, i) => {
    const page = pages[c.pageIndex]
    const text = page.text.slice(c.start, c.end).replace(/\s+/g, ' ').trim().slice(0, EXCERPT_MAX)
    return { id: `x${i + 1}`, text, source: page.title, page: page.page }
  })
}
