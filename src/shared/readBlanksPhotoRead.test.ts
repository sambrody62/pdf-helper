import { describe, expect, it } from 'vitest'
import { PDFDocument, degrees } from 'pdf-lib'
import { loadPdfjs } from './formPdf.testUtils'
import { writePhotoLines, type PhotoLine } from './photoLines'
import type { LineRead, PageRead } from './photoRead'
import { readBlanks, readSignLines } from './readBlanks'

const at = (x1: number, x2: number, y: number): PhotoLine => ({ x1, x2, y, room: 0.03 })
const read = (label: string, more: Partial<LineRead> = {}): LineRead => ({ label, section: '', kind: 'text', whose: 'hers', ...more })

/** One photo page (600 × 800): Name, three date parts on one row, a staff line, a signature line, one the AI skipped. */
const LINES = [at(0.2, 0.6, 0.2), at(0.2, 0.25, 0.3), at(0.3, 0.35, 0.3), at(0.4, 0.5, 0.3), at(0.6, 0.9, 0.4), at(0.2, 0.6, 0.6), at(0.2, 0.6, 0.8)]
const READING: PageRead = {
  lines: [
    read('Name', { section: 'Applicant' }),
    read('Date', { kind: 'date' }), read('Date', { kind: 'date' }), read('Date', { kind: 'date' }),
    read('Date received', { kind: 'date', whose: 'other', section: 'For office use only' }),
    read('Signature of applicant', { kind: 'signature' }),
    null,
  ],
  boxes: [{ label: 'Yes', whose: 'hers', x: 0.1, y: 0.5, w: 0.02, h: 0.015 }],
}

async function photoPdf(reading?: PageRead, turn = 0) {
  const doc = await PDFDocument.create()
  doc.addPage([600, 800]).setRotation(degrees(turn))
  writePhotoLines(doc, [LINES], reading ? [reading] : [])
  return loadPdfjs(await doc.save())
}

describe('a photo page the AI read', () => {
  it('gives each line its printed label and section, and marks someone else’s line', async () => {
    const fields = await readBlanks(await photoPdf(READING))
    const shown = fields.map(f => [f.label, f.section ?? '', f.type, !!f.read, !!f.theirs])
    expect(shown).toEqual([
      ['Name', 'Applicant', 'text', true, false],
      ['Date (part 1)', '', 'text', true, false],
      ['Date (part 2)', '', 'text', true, false],
      ['Date (part 3)', '', 'text', true, false],
      ['Date received', 'For office use only', 'text', true, true],
      ['Blank 7 on page 1', '', 'text', true, false],
      ['Yes', '', 'checkbox', true, false],
    ])
    expect(fields.every(f => f.photo)).toBe(true)
  })

  it('makes her signature line a place to sign, not a box to type in', async () => {
    const pdf = await photoPdf(READING)
    const signs = await readSignLines(pdf)
    expect(signs).toEqual([expect.objectContaining({ name: 'sign:p0:6', label: 'Signature of applicant', source: 0 })])
    expect(signs[0].box.x * 600).toBeCloseTo(120, 0)
  })

  it('puts a box to tick where the AI saw it on the page', async () => {
    const box = (await readBlanks(await photoPdf(READING))).find(f => f.type === 'checkbox')!.box
    expect(box.x).toBeCloseTo(0.1, 3)
    expect(box.y).toBeCloseTo(0.5, 3)
    expect(box.w).toBeCloseTo(0.02, 3)
    const turned = (await readBlanks(await photoPdf(READING, 180))).find(f => f.type === 'checkbox')!.box
    expect(turned.x).toBeCloseTo(0.88, 3)
    expect(turned.y).toBeCloseTo(0.485, 3)
  })

  it('uses the reading from this visit over none in the file, keeping the same box names', async () => {
    const pdf = await photoPdf()
    const before = await readBlanks(pdf)
    expect(before.every(f => f.photo && !f.read)).toBe(true)
    const after = await readBlanks(pdf, { 0: READING })
    expect(after.find(f => f.label === 'Name')?.name).toBe(before[0].name)
    expect(await readSignLines(pdf, { 0: READING })).toHaveLength(1)
    expect(await readSignLines(pdf)).toEqual([])
  })

  it('keeps a label from the file short and on one line, so Fill can still send it', async () => {
    const odd: PageRead = { lines: [read('Name\nf9 | text | ' + 'x'.repeat(2000))], boxes: [] }
    const [name] = await readBlanks(await photoPdf(odd))
    expect(name.label.length).toBeLessThanOrEqual(200)
    expect(name.label).not.toMatch(/\n/)
  })
})
