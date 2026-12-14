import { describe, it, expect } from 'vitest'
import { PDFDocument, StandardFonts, degrees, type PDFFont } from 'pdf-lib'
import { buildPdf } from './buildPdf'
import { openDoc, pageRef } from './buildPdf.testUtils'
import { frameOf, toPdf } from './buildPdfOverlays'
import { loadPdfjs } from './formPdf.testUtils'
import { readBlanks } from './readBlanks'
import { blankTexts } from './buildPdfBlanks'
import { blankName } from './blankLines'

const width = (font: PDFFont, s: string, size: number) =>
  Array.from(s).reduce((n, c) => n + font.widthOfTextAtSize(c, size), 0)

interface Item { str: string; transform: number[]; width: number }

async function textItems(bytes: Uint8Array, page = 1): Promise<Item[]> {
  const pdf = await loadPdfjs(bytes)
  return (await (await pdf.getPage(page)).getTextContent()).items as Item[]
}

/** "Case No. ______" plus a real form box on page 1; page 2 empty. */
async function casePdf() {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([600, 800])
  page.drawText('Case No. ______________', { x: 50, y: 700, size: 10, font })
  doc.getForm().createTextField('first').addToPage(page, { x: 50, y: 600, width: 150, height: 20 })
  doc.addPage([600, 800])
  const bytes = await doc.save()
  const [blank] = await readBlanks(await loadPdfjs(bytes.slice()))
  return { bytes, font, blank }
}

describe('buildPdf with blank lines', () => {
  it('writes her words on the line, left-aligned just above it, and still fills real boxes', async () => {
    const { bytes, font, blank } = await casePdf()
    const doc = openDoc(bytes, [pageRef(0), pageRef(1)], { fields: { first: 'Jane', [blank.name]: 'FA-123' } })
    const items = await textItems(await buildPdf(doc))
    const typed = items.find(i => i.str === 'FA-123')!
    const lineStart = 50 + width(font, 'Case No. ', 10)
    expect(typed.transform[4]).toBeCloseTo(lineStart + 1, 0)
    expect(typed.transform[5]).toBeCloseTo(700, 0)
    expect(typed.transform[0]).toBeCloseTo(10, 0)
    expect(items.some(i => i.str.includes('Jane'))).toBe(true)
  })

  it('makes long words smaller so they fit on the line', async () => {
    const { bytes, blank } = await casePdf()
    const long = 'A very long answer that is much wider than the line'
    const items = await textItems(await buildPdf(openDoc(bytes, [pageRef(0)], { fields: { [blank.name]: long } })))
    const typed = items.find(i => i.str === long)!
    expect(typed.transform[0]).toBeLessThan(10)
    expect(typed.width).toBeLessThanOrEqual(blank.box.w * 600)
  })

  it('follows the page: moved pages keep their words, deleted pages drop them', async () => {
    const { bytes, blank } = await casePdf()
    const moved = await buildPdf(openDoc(bytes, [pageRef(1), pageRef(0)], { fields: { [blank.name]: 'FA-123' } }))
    expect((await textItems(moved, 2)).some(i => i.str === 'FA-123')).toBe(true)
    const gone = await buildPdf(openDoc(bytes, [pageRef(1)], { fields: { [blank.name]: 'FA-123' } }))
    expect((await textItems(gone, 1)).some(i => i.str === 'FA-123')).toBe(false)
  })

  it('writes the right way up on a page the PDF turns by 90°', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.setRotation(degrees(90))
    page.drawText('Name: __________', { ...toPdf(frameOf(page), 100, 200), size: 10, font, rotate: degrees(90) })
    const bytes = await doc.save()
    const [blank] = await readBlanks(await loadPdfjs(bytes.slice()))
    const items = await textItems(await buildPdf(openDoc(bytes, [pageRef(0)], { fields: { [blank.name]: 'Ann' } })))
    const typed = items.find(i => i.str === 'Ann')!
    const at = toPdf(frameOf(page), 100 + width(font, 'Name: ', 10) + 1, 200)
    expect(typed.transform.slice(0, 2).map(Math.round)).toEqual([0, 10])
    expect(typed.transform[4]).toBeCloseTo(at.x, 0)
    expect(typed.transform[5]).toBeCloseTo(at.y, 0)
  })

  it('leaves empty blanks alone', async () => {
    const { bytes, blank } = await casePdf()
    const out = await buildPdf(openDoc(bytes, [pageRef(0)], { fields: { [blank.name]: '  ' } }))
    expect((await textItems(out)).map(i => i.str.trim()).filter(Boolean)).toEqual(['Case No. ______________'])
  })

  it('draws a check on a box to tick found in a photo that she ticked, and nothing on one she left', async () => {
    const doc = await PDFDocument.create()
    const kit = { font: await doc.embedFont(StandardFonts.Helvetica), charset: undefined } as never
    const box = { x: 0.1, y: 0.2, w: 0.02, h: 0.015 }
    const ticked = blankName(0, 901, box)
    const left = blankName(0, 902, { ...box, x: 0.3 })
    const marks = blankTexts({ [ticked]: true, [left]: false }, 0, 'p0', { width: 600, height: 800 }, kit)
    expect(marks).toEqual([{ id: ticked, pageId: 'p0', kind: 'check', box }])
  })
})
