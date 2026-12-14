import { describe, it, expect } from 'vitest'
import { PDFDocument, PDFName, PDFString, StandardFonts, degrees, rgb, type PDFFont } from 'pdf-lib'
import { readBlanks, readSignLines } from './readBlanks'
import { loadPdfjs } from './formPdf.testUtils'
import { frameOf, toPdf } from './buildPdfOverlays'
import { writePhotoLines } from './photoLines'

const width = (font: PDFFont, s: string, size: number) =>
  Array.from(s).reduce((n, c) => n + font.widthOfTextAtSize(c, size), 0)
const SENTENCE = '______ , 20 ___ , affects real estate in ________ county'

/** A court-style page: typed blanks, a line with its label under it, and a drawn Word-style line. */
async function courtPdf() {
  const doc = await PDFDocument.create()
  const helv = await doc.embedFont(StandardFonts.Helvetica)
  const times = await doc.embedFont(StandardFonts.TimesRoman)
  const page = doc.addPage([600, 800])
  page.drawText('Petitioner A: ______________', { x: 50, y: 740, size: 10, font: helv })
  page.drawText('________________________', { x: 50, y: 680, size: 10, font: helv })
  page.drawText('Petitioner/Joint Petitioner A', { x: 50, y: 671, size: 8, font: helv })
  page.drawText(SENTENCE, { x: 60, y: 600, size: 10, font: times })
  page.drawText('Case No.', { x: 300, y: 500, size: 10, font: helv })
  page.drawRectangle({ x: 345, y: 498.8, width: 80, height: 0.5, color: rgb(0, 0, 0) })
  return { bytes: await doc.save(), helv, times }
}

describe('readBlanks', () => {
  it('finds every blank on a court-style page with its label and box', async () => {
    const { bytes, helv, times } = await courtPdf()
    const fields = await readBlanks(await loadPdfjs(bytes))
    expect(fields.map(f => f.label)).toEqual([
      'Petitioner A', 'Petitioner/Joint Petitioner A', 'Blank 3 on page 1', '20', 'affects real estate in ___ county', 'Case No.',
    ])
    const first = fields[0].box
    expect(first.x * 600).toBeCloseTo(50 + width(helv, 'Petitioner A: ', 10), 0)
    expect(first.w * 600).toBeCloseTo(width(helv, '______________', 10), 0)
    expect((first.y + first.h) * 800).toBeCloseTo(800 - 740, 0)
    expect(first.h * 800).toBeCloseTo(13, 0)
    const year = fields[3].box
    expect(year.x * 600).toBeCloseTo(60 + width(times, SENTENCE.slice(0, SENTENCE.indexOf('___ , affects')), 10), 0)
    expect(year.w * 600).toBeCloseTo(width(times, '___', 10), 0)
    const caseNo = fields[5].box
    expect(caseNo.x * 600).toBeCloseTo(345, 0)
    expect((caseNo.y + caseNo.h) * 800).toBeCloseTo(800 - 501.3, 0)
    expect(fields.every(f => f.type === 'text' && f.source === 0)).toBe(true)
  })

  it('reads the lines to sign on apart from the blanks to type on', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('Name: ______________', { x: 50, y: 740, size: 10, font })
    page.drawText('Signature of applicant: ______________', { x: 50, y: 700, size: 10, font })
    const pdf = await loadPdfjs(await doc.save())
    expect((await readBlanks(pdf)).map(f => f.label)).toEqual(['Name'])
    expect((await readSignLines(pdf)).map(l => [l.label, l.source])).toEqual([['Signature of applicant', 0]])
  })

  it('reads a page the PDF turns by 90° the way it is shown', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.setRotation(degrees(90))
    // Written turned, so it reads left to right on the turned page (800 wide, 600 tall).
    const at = toPdf(frameOf(page), 100, 200)
    page.drawText('Name: __________', { ...at, size: 10, font, rotate: degrees(90) })
    // Text that runs sideways on the shown page is not a blank to fill.
    page.drawText('Side: __________', { x: 300, y: 300, size: 10, font })
    const fields = await readBlanks(await loadPdfjs(await doc.save()))
    expect(fields).toHaveLength(1)
    const [f] = fields
    expect(f.label).toBe('Name')
    expect(f.box.x * 800).toBeCloseTo(100 + width(font, 'Name: ', 10), 0)
    expect(f.box.w * 800).toBeCloseTo(width(font, '__________', 10), 0)
    expect((f.box.y + f.box.h) * 600).toBeCloseTo(200, 0)
    expect(f.box.h * 600).toBeCloseTo(13, 0)
  })

  it('skips a blank that a real form box already covers', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('First name: ______________', { x: 50, y: 700, size: 10, font })
    page.drawText('Last name: ______________', { x: 50, y: 650, size: 10, font })
    doc.getForm().createTextField('first').addToPage(page, { x: 100, y: 697, width: 90, height: 14 })
    const fields = await readBlanks(await loadPdfjs(await doc.save()))
    expect(fields.map(f => f.label)).toEqual(['Last name'])
  })

  it('skips a blank already written on by a note or stamp, but not one under a link', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('State: ______________', { x: 50, y: 700, size: 10, font })
    page.drawText('County: ______________', { x: 50, y: 650, size: 10, font })
    page.drawText('City: ______________', { x: 50, y: 600, size: 10, font })
    const annot = (subtype: string, rect: number[]) =>
      doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: subtype, Rect: rect, Contents: PDFString.of('Texas') }))
    page.node.set(PDFName.of('Annots'), doc.context.obj([
      annot('FreeText', [80, 698, 160, 712]), annot('Stamp', [80, 648, 160, 662]), annot('Link', [70, 598, 160, 612]),
    ]))
    const fields = await readBlanks(await loadPdfjs(await doc.save()))
    expect(fields.map(f => f.label)).toEqual(['City'])
  })

  it('gives repeated address blocks their own sections and leaves out the signature line', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    const text = (s: string, x: number, y: number, size = 10) => page.drawText(s, { x, y, size, font })
    for (const [title, top] of [['Petitioner:', 700], ['Respondent:', 600]] as const) {
      text(title, 50, top)
      text('Name: ______________________', 60, top - 16)
      text('Address: ____________________', 60, top - 32)
    }
    text('____________________', 60, 450)
    text('Signature of Petitioner', 60, 440, 8)
    text('Date: __________', 300, 450)
    const fields = await readBlanks(await loadPdfjs(await doc.save()))
    expect(fields.map(f => [f.label, f.section])).toEqual([
      ['Name', 'Petitioner'], ['Address', 'Petitioner'], ['Name', 'Respondent'], ['Address', 'Respondent'], ['Date', undefined],
    ])
  })

  it('reads the lines a photo page carries as blanks sized to the room over each line', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([600, 800])
    doc.addPage([600, 800])
    writePhotoLines(doc, [[], [{ x1: 0.2, x2: 0.6, y: 0.5, room: 20 / 800 }, { x1: 0.2, x2: 0.6, y: 0.7, room: 0.005 }]])
    const pdf = await loadPdfjs(await doc.save())
    const fields = await readBlanks(pdf)
    expect(fields.map(f => [f.label, f.source])).toEqual([['Blank 1 on page 2', 1], ['Blank 2 on page 2', 1]])
    const [first, second] = fields.map(f => f.box)
    expect(first.x * 600).toBeCloseTo(120, 0)
    expect(first.w * 600).toBeCloseTo(240, 0)
    // One size on the page: the cramped line's 8 (of two lines, the smaller middle), so each box is 1.3 × 8.
    expect(first.h * 800).toBeCloseTo(1.3 * 8, 1)
    expect(second.h * 800).toBeCloseTo(1.3 * 8, 1)
    expect(await readSignLines(pdf)).toEqual([])
  })

  it('marks photo blanks, and still reads them once her answers are written on the page (a saved copy)', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    writePhotoLines(doc, [[{ x1: 0.2, x2: 0.6, y: 0.5, room: 0.03 }, { x1: 0.2, x2: 0.6, y: 0.7, room: 0.03 }]])
    // Her answer, drawn on the first line when she saved.
    page.drawText('Maria Delgado', { x: 125, y: 402, size: 10, font })
    const fields = await readBlanks(await loadPdfjs(await doc.save()))
    expect(fields.map(f => [f.label, f.photo])).toEqual([['Blank 1 on page 1', true]])
    expect((fields[0].box.y + fields[0].box.h) * 800).toBeCloseTo(0.7 * 800 - 2, 0)
  })

  it('reads a photo page turned upside down where it now shows', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([600, 800]).setRotation(degrees(180))
    writePhotoLines(doc, [[{ x1: 0.2, x2: 0.6, y: 0.25, room: 0.03 }]])
    const [f] = await readBlanks(await loadPdfjs(await doc.save()))
    expect(f.box.x * 600).toBeCloseTo(240, 0)
    expect((f.box.y + f.box.h) * 800).toBeCloseTo(600 - 2, 0)
  })

  it('reads each PDF once', async () => {
    const pdf = await loadPdfjs((await courtPdf()).bytes)
    expect(readBlanks(pdf)).toBe(readBlanks(pdf))
  })
})
