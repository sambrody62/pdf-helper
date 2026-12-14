import { describe, it, expect, vi } from 'vitest'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { readAiFields } from './describeFields'
import * as service from '../../shared/aiService'
import { askForFill as ask } from './fillClient'
import { fillFields } from '../../shared/buildPdfForm'
import { addStateDropdown, addYesNoCheckboxes } from '../../shared/formPdf.testUtils'
import { writePhotoLines } from '../../shared/photoLines'

vi.mock('../../shared/aiService', async orig => ({ ...(await orig()), fillForm: vi.fn() }))

/** What the app keeps when the service answers these values. */
async function askForFill(fields: Parameters<typeof ask>[0]['fields'], values: Record<string, string>) {
  vi.mocked(service.fillForm).mockResolvedValue({ values, sources: {}, unsure: [], questions: [] })
  return (await ask({ fields, details: {}, facts: [], answers: [] })).values
}

// The Node build of pdf.js (no worker file needed in tests).
const load = async (bytes: Uint8Array) =>
  (await getDocument({ data: bytes }).promise) as unknown as PDFDocumentProxy

async function makeForm(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([600, 800])
  page.drawText('First name', { x: 40, y: 705, size: 12, font })
  const form = doc.getForm()
  form.createTextField('first').addToPage(page, { x: 150, y: 700, width: 200, height: 20 })
  form.createCheckBox('agree').addToPage(page, { x: 150, y: 650, width: 15, height: 15 })
  const dd = form.createDropdown('state')
  dd.addOptions(['NJ', 'NY'])
  dd.addToPage(page, { x: 150, y: 600, width: 100, height: 20 })
  doc.addPage([600, 800])
  return doc.save()
}

describe('readAiFields', () => {
  it('reads real form boxes and their labels from a PDF', async () => {
    const pdf = await load(await makeForm())
    const fields = await readAiFields(pdf, [0, 1])
    expect(fields).toEqual(expect.arrayContaining([
      { name: 'first', type: 'text', page: 1, label: 'First name' },
      expect.objectContaining({ name: 'agree', type: 'checkbox', page: 1 }),
      expect.objectContaining({ name: 'state', type: 'choice', options: [{ value: 'NJ', label: 'NJ' }, { value: 'NY', label: 'NY' }] }),
    ]))
    expect(fields).toHaveLength(3)
  })

  it('numbers pages the way they are shown now, after moving pages', async () => {
    const pdf = await load(await makeForm())
    const fields = await readAiFields(pdf, [1, 0])
    expect(fields.find(f => f.name === 'first')?.page).toBe(2)
  })

  it('round-trips AI picks for a checkbox group, a paired dropdown and a radio into the saved file', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    await addYesNoCheckboxes(doc, page, 'married', 700)
    addStateDropdown(doc.getForm(), page, 'state', 500)
    page.drawText('Single', { x: 120, y: 303, size: 10, font })
    page.drawText('Married', { x: 220, y: 303, size: 10, font })
    const radio = doc.getForm().createRadioGroup('status')
    radio.addOptionToPage('0', page, { x: 100, y: 300, width: 15, height: 15 })
    radio.addOptionToPage('1', page, { x: 200, y: 300, width: 15, height: 15 })
    const bytes = await doc.save()

    const fields = await readAiFields(await load(bytes.slice()), [0])
    const answer = { married: 'No', state: 'California', status: 'Married' }
    const values = await askForFill(fields, answer)
    expect(values).toEqual({ married: 'No', state: 'CA', status: '1' })

    const out = await PDFDocument.load(bytes)
    fillFields(out.getForm(), values, await out.embedFont(StandardFonts.Helvetica))
    const form = out.getForm()
    expect(form.getCheckBox('married').acroField.getWidgets().map(w => w.getAppearanceState()?.decodeText())).toEqual(['Off', 'No'])
    expect(form.getDropdown('state').getSelected()).toEqual(['California'])
    expect(form.getRadioGroup('status').getSelected()).toBe('1')
  })

  it('gives each box its section heading and table row, and keeps a read-only total as context', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([612, 792])
    const text = (s: string, x: number, y: number, size = 9) => page.drawText(s, { x, y, size, font })
    const form = doc.getForm()
    const box = (name: string, x: number, y: number) => {
      const f = form.createTextField(name)
      f.addToPage(page, { x, y, width: 45, height: 10, borderWidth: 0 })
      return f
    }
    text('MONTHLY INCOME', 36, 680, 12)
    text('Last month', 477, 637)
    for (const [i, [mark, words, y]] of ([['a.', 'Salary or wages', 628], ['b.', 'Overtime', 616]] as const).entries()) {
      text(mark, 51, y)
      text(`${words} .......................`, 66, y)
      box(`last${i}`, 482, y - 3)
    }
    text('c.', 51, 604)
    text('TOTAL .......................', 66, 604)
    box('total', 482, 601).enableReadOnly()
    const fields = await readAiFields(await load(await doc.save()), [0])
    expect(fields.map(f => [f.label, f.section, f.row, f.readOnly])).toEqual([
      ['a. Salary or wages – Last month', 'MONTHLY INCOME', 'a. Salary or wages', undefined],
      ['b. Overtime – Last month', 'MONTHLY INCOME', 'b. Overtime', undefined],
      ['c. TOTAL – Last month', 'MONTHLY INCOME', 'c. TOTAL', true],
    ])
  })

  it('finds nothing in a PDF without boxes', async () => {
    const doc = await PDFDocument.create()
    doc.addPage()
    const pdf = await load(await doc.save())
    expect(await readAiFields(pdf, [0])).toEqual([])
  })

  it('lists blank lines with their words, numbered by the pages as shown, and their answers come back by name', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    doc.addPage([600, 800])
    doc.addPage([600, 800]).drawText('Case No. ______________', { x: 50, y: 700, size: 10, font })
    const pdf = await load(await doc.save())
    const fields = await readAiFields(pdf, [1, 0])
    expect(fields).toEqual([{ name: expect.stringMatching(/^blank:p1:1@/), type: 'text', page: 1, label: 'Case No.' }])
    const reply = { [fields[0].name]: 'FA-123' }
    expect(await askForFill(fields, reply)).toEqual(reply)
  })

  it('gives blank lines the section they sit in', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('Respondent:', { x: 50, y: 716, size: 10, font })
    page.drawText('Name: ______________', { x: 60, y: 700, size: 10, font })
    const fields = await readAiFields(await load(await doc.save()), [0])
    expect(fields).toEqual([expect.objectContaining({ label: 'Name', section: 'Respondent' })])
  })

  it('marks lines found in a photo, so Fill can leave them out', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    writePhotoLines(doc, [[{ x1: 0.2, x2: 0.6, y: 0.5, room: 0.03 }]])
    const fields = await readAiFields(await load(await doc.save()), [0])
    expect(fields).toEqual([expect.objectContaining({ label: 'Blank 1 on page 1', photo: true })])
  })

  it('gives Fill a photo page the AI read like any other: its labels, boxes to tick, and someone else’s lines read-only', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    writePhotoLines(doc, [[{ x1: 0.2, x2: 0.6, y: 0.3, room: 0.03 }, { x1: 0.2, x2: 0.6, y: 0.5, room: 0.03 }]])
    const read = {
      lines: [{ label: 'Name', section: '', kind: 'text' as const, whose: 'hers' as const }, { label: 'Staff', section: 'Office use', kind: 'text' as const, whose: 'other' as const }],
      boxes: [{ label: 'Yes', whose: 'hers' as const, x: 0.1, y: 0.7, w: 0.02, h: 0.02 }],
    }
    const fields = await readAiFields(await load(await doc.save()), [0], { 0: read })
    expect(fields.map(f => [f.label, f.type, !!f.photo, !!f.readOnly])).toEqual([
      ['Name', 'text', false, false], ['Staff', 'text', false, true], ['Yes', 'checkbox', false, false],
    ])
  })
})
