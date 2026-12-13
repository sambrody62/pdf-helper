import { describe, it, expect } from 'vitest'
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { readFormData, readFormFields } from './formFields'
import { addStateDropdown, addYesNoCheckboxes, loadPdfjs } from './formPdf.testUtils'

async function makeForm(rotate = 0): Promise<PDFDocumentProxy> {
  const doc = await PDFDocument.create()
  doc.addPage([600, 800])
  const page = doc.addPage([600, 800])
  page.setRotation(degrees(rotate))
  const form = doc.getForm()
  const first = form.createTextField('First')
  first.setText('Jane')
  first.addToPage(page, { x: 60, y: 720, width: 240, height: 20, borderWidth: 0 })
  const notes = form.createTextField('Notes')
  notes.enableMultiline()
  notes.addToPage(page, { x: 60, y: 600, width: 240, height: 60, borderWidth: 0 })
  const agree = form.createCheckBox('Agree')
  agree.addToPage(page, { x: 60, y: 500, width: 15, height: 15, borderWidth: 0 })
  agree.check()
  const color = form.createRadioGroup('Color')
  color.addOptionToPage('Red', page, { x: 60, y: 400, width: 15, height: 15, borderWidth: 0 })
  color.addOptionToPage('Blue', page, { x: 120, y: 400, width: 15, height: 15, borderWidth: 0 })
  color.select('Blue')
  const state = form.createDropdown('State')
  state.addOptions(['TX', 'CA'])
  state.select('CA')
  state.addToPage(page, { x: 60, y: 300, width: 120, height: 20, borderWidth: 0 })
  form.createButton('Go').addToPage('Go', page, { x: 300, y: 100, width: 60, height: 20 })
  const bytes = await doc.save()
  return (await pdfjs.getDocument({ data: bytes }).promise) as unknown as PDFDocumentProxy
}

describe('readFormFields', () => {
  it('reads a digit-box (comb) text box with how many boxes it has', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage([600, 800])
    const ssn = doc.getForm().createTextField('SSN part 1')
    ssn.setMaxLength(3)
    ssn.enableCombing()
    ssn.addToPage(page, { x: 60, y: 700, width: 60, height: 20, borderWidth: 0 })
    doc.getForm().createTextField('Name').addToPage(page, { x: 60, y: 600, width: 200, height: 20, borderWidth: 0 })
    const pdf = (await pdfjs.getDocument({ data: await doc.save() }).promise) as unknown as PDFDocumentProxy
    const [digits, name] = await readFormFields(pdf)
    expect(digits.comb).toBe(3)
    expect(name.comb).toBeUndefined()
  })

  it('reads how many letters a text box takes, when the PDF sets a limit', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage([600, 800])
    const year = doc.getForm().createTextField('Year')
    year.setMaxLength(2)
    year.addToPage(page, { x: 60, y: 700, width: 30, height: 20, borderWidth: 0 })
    doc.getForm().createTextField('Name').addToPage(page, { x: 60, y: 600, width: 200, height: 20, borderWidth: 0 })
    const pdf = (await pdfjs.getDocument({ data: await doc.save() }).promise) as unknown as PDFDocumentProxy
    const [limited, name] = await readFormFields(pdf)
    expect(limited.maxLength).toBe(2)
    expect(name.maxLength).toBeUndefined()
  })

  it('finds text, multi-line, checkbox, radio and dropdown boxes, skipping buttons', async () => {
    const fields = await readFormFields(await makeForm())
    expect(fields.map(f => [f.name, f.type])).toEqual([
      ['First', 'text'], ['Notes', 'text'], ['Agree', 'checkbox'],
      ['Color', 'radio'], ['Color', 'radio'], ['State', 'choice'],
    ])
    expect(fields.every(f => f.source === 1)).toBe(true)
    expect(fields[1].multiline).toBe(true)
    expect(fields[0].multiline).toBeFalsy()
    expect(fields.filter(f => f.type === 'radio').map(f => f.exportValue)).toEqual(['Red', 'Blue'])
    expect(fields[5].options).toEqual([{ value: 'TX', label: 'TX' }, { value: 'CA', label: 'CA' }])
  })

  it('gives boxes as top-left page fractions', async () => {
    const [first] = await readFormFields(await makeForm())
    expect(first.box.x).toBeCloseTo(60 / 600, 2)
    expect(first.box.y).toBeCloseTo((800 - 740) / 800, 2)
    expect(first.box.w).toBeCloseTo(240 / 600, 2)
    expect(first.box.h).toBeCloseTo(20 / 800, 2)
  })

  it('applies the page own rotation', async () => {
    const [first] = await readFormFields(await makeForm(90))
    // Turned 90° clockwise the page is 800 wide, 600 tall.
    expect(first.box.w).toBeCloseTo(20 / 800, 2)
    expect(first.box.h).toBeCloseTo(240 / 600, 2)
    // The box bottom edge (y = 720) is now its left side.
    expect(first.box.x).toBeCloseTo(720 / 800, 2)
    expect(first.box.y).toBeCloseTo(60 / 600, 2)
  })

  it('returns an empty list for a PDF with no form', async () => {
    const doc = await PDFDocument.create()
    doc.addPage()
    const pdf = await pdfjs.getDocument({ data: await doc.save() }).promise
    expect(await readFormFields(pdf as unknown as PDFDocumentProxy)).toEqual([])
  })
})

describe('readFormData', () => {
  it('reads the values already in the PDF', async () => {
    const { values } = await readFormData(await makeForm())
    expect(values).toEqual({ First: 'Jane', Notes: '', Agree: true, Color: 'Blue', State: 'CA' })
  })
})

describe('box labels', () => {
  it('names a box by the words beside it, else "Box N on page P", never its inside name', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('First name', { x: 20, y: 705, size: 12, font })
    const form = doc.getForm()
    form.createTextField('topmostSubform[0].Page1[0].f1_01[0]').addToPage(page, { x: 150, y: 700, width: 200, height: 20 })
    form.createTextField('f1_02[0]').addToPage(page, { x: 150, y: 400, width: 200, height: 20 })
    const fields = await readFormFields(await loadPdfjs(await doc.save()))
    expect(fields.map(f => f.label)).toEqual(['First name', 'Box 2 on page 1'])
  })

  it('names each radio button by the words right of it', async () => {
    const doc = await PDFDocument.create()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    const page = doc.addPage([600, 800])
    page.drawText('Status', { x: 20, y: 703, size: 10, font })
    page.drawText('Single', { x: 120, y: 703, size: 10, font })
    page.drawText('Married', { x: 220, y: 703, size: 10, font })
    const radio = doc.getForm().createRadioGroup('status')
    radio.addOptionToPage('0', page, { x: 100, y: 700, width: 15, height: 15 })
    radio.addOptionToPage('1', page, { x: 200, y: 700, width: 15, height: 15 })
    const fields = await readFormFields(await loadPdfjs(await doc.save()))
    expect(fields.map(f => [f.label, f.exportLabel])).toEqual([['Status', 'Single'], ['Status', 'Married']])
  })
})

describe('checkbox groups and paired dropdowns', () => {
  async function makeGroupForm() {
    const doc = await PDFDocument.create()
    const page = doc.addPage([600, 800])
    const box = await addYesNoCheckboxes(doc, page, 'married', 700)
    box.acroField.dict.set(PDFName.of('V'), PDFName.of('No'))
    box.acroField.getWidgets()[1].setAppearanceState(PDFName.of('No'))
    const dd = addStateDropdown(doc.getForm(), page, 'state', 500)
    dd.select('California')
    return loadPdfjs(await doc.save())
  }

  it('gives each box in a checkbox group its own on-value and the words next to it', async () => {
    const { fields } = await readFormData(await makeGroupForm())
    const boxes = fields.filter(f => f.name === 'married')
    expect(boxes.map(f => [f.type, f.exportValue, f.exportLabel])).toEqual([
      ['checkbox', 'Yes', 'Yes'], ['checkbox', 'No', 'No'],
    ])
  })

  it('reads a checkbox group answer as the ticked on-value, not true', async () => {
    const { values } = await readFormData(await makeGroupForm())
    expect(values.married).toBe('No')
  })

  it('keeps a lone checkbox as true or false with no on-value', async () => {
    const fields = await readFormFields(await makeForm())
    expect(fields.find(f => f.name === 'Agree')?.exportValue).toBeUndefined()
  })

  it('reads dropdown choices as saved value plus shown words', async () => {
    const { fields } = await readFormData(await makeGroupForm())
    expect(fields.find(f => f.name === 'state')?.options).toEqual([
      { value: 'NJ', label: 'New Jersey' }, { value: 'CA', label: 'California' },
    ])
  })
})
