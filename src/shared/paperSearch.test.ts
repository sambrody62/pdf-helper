import { describe, expect, it } from 'vitest'
import { searchPapers, selectExcerpts, stem, wordsOf, type SearchPage } from './paperSearch'

const filler = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')

const order: SearchPage = {
  docId: 'd1', title: 'Custody order', page: 2,
  text: `${filler(150)} The father shall have parenting time every other weekend. ${filler(150)} Child support is $400 per month. ${filler(40)}`,
}
const lease: SearchPage = { docId: 'd2', title: 'Lease', page: 1, text: 'Rent is $900 per month. The tenant lives at 12 Oak St.' }

describe('words', () => {
  it('folds plurals and endings together', () => {
    expect(stem('Dates')).toBe(stem('date'))
    expect(stem('addresses')).toBe(stem('address'))
    expect(stem('parties')).toBe(stem('party'))
    expect(stem('living')).toBe(stem('lives'))
    expect(stem('married')).toBe(stem('marry'))
    expect(stem("father's")).toBe(stem('father'))
    expect(stem('monthly')).toBe(stem('month'))
  })

  it('drops little words and keeps numbers', () => {
    expect(wordsOf('The case number is 2025FA001234')).toEqual(['cas', 'number', '2025fa001234'])
  })
})

describe('searchPapers', () => {
  it('finds the passage around the words with its paper title and page', () => {
    const [hit] = searchPapers('child support', [lease, order])
    expect(hit).toMatchObject({ title: 'Custody order', page: 2, docId: 'd1' })
    expect(hit.text).toContain('Child support is $400 per month.')
    expect(hit.text.length).toBeLessThanOrEqual(600)
  })

  it('marks where each searched word is in the passage', () => {
    const [hit] = searchPapers('supports', [order])
    expect(hit.marks.map(([a, b]) => hit.text.slice(a, b))).toEqual(['support'])
  })

  it('ranks the words side by side above the same words far apart', () => {
    const apart: SearchPage = { title: 'Letter', page: 1, text: 'Parenting is hard. We have time to talk.' }
    const together: SearchPage = { title: 'Order', page: 3, text: 'Mom has parenting time on Sundays.' }
    expect(searchPapers('parenting time', [apart, together]).map(h => h.title)).toEqual(['Order', 'Letter'])
  })

  it('finds nothing for an empty search or no match', () => {
    expect(searchPapers('  the  ', [order])).toEqual([])
    expect(searchPapers('zebra', [order, lease])).toEqual([])
  })

  it('does not give the same part of a page twice', () => {
    const hits = searchPapers('support', [order])
    expect(hits).toHaveLength(1)
  })

  it('keeps to the limit', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ title: `P${i}`, page: 1, text: 'rent due' }))
    expect(searchPapers('rent', many, 5)).toHaveLength(5)
  })
})

describe('selectExcerpts', () => {
  const keep = (t: string) => t

  it('gives short passages with ids, the paper title and page for what the form needs', () => {
    const out = selectExcerpts(['Monthly rent', 'Child support amount'], [order, lease], keep)
    expect(out.map(e => [e.id, e.source, e.page])).toEqual([['x1', 'Lease', 1], ['x2', 'Custody order', 2]])
    expect(out[1].text).toContain('Child support is $400 per month.')
    expect(out.every(e => e.text.length <= 800)).toBe(true)
  })

  it('hides private numbers with the callback it is given', () => {
    const page = { title: 'Letter', page: 1, text: 'Your license D1234567 expires in May.' }
    const [e] = selectExcerpts(['license expires'], [page], t => t.replace('D1234567', "[Driver's license]"))
    expect(e.text).toBe("Your license [Driver's license] expires in May.")
  })

  it('hides a private number before cutting pages into passages, so no passage holds part of one', () => {
    // The first passage ends near letter 600: right between "123 45" and "6789".
    const text = `${'pad '.repeat(146)}ab SSN 123 45 6789 is on file. ${filler(120)}`
    const hide = (t: string) => t.replace(/\d{3} \d{2} \d{4}/g, '[SSN on file]')
    const out = selectExcerpts(['SSN'], [{ title: 'Order', page: 1, text }], hide)
    expect(out.length).toBeGreaterThan(0)
    for (const e of out) expect(e.text).not.toMatch(/123|6789/)
  })

  it('needs most of the words of a long label, so one common word is not enough', () => {
    const page = { title: 'Letter', page: 1, text: 'Print your name here.' }
    expect(selectExcerpts(['Name of the court clerk'], [page], keep)).toEqual([])
  })

  it('gives each passage only once and no more than the most it is asked for', () => {
    const pages = Array.from({ length: 30 }, (_, i) => ({ title: `P${i}`, page: 1, text: `rent paid ${i}` }))
    expect(selectExcerpts(['rent', 'rent paid', 'rent'], pages, keep, 20)).toHaveLength(20)
    const once = selectExcerpts(['support', 'child support'], [order], keep)
    expect(once).toHaveLength(1)
  })

  it('gives nothing when there are no papers', () => {
    expect(selectExcerpts(['Name'], [], keep)).toEqual([])
  })
})
