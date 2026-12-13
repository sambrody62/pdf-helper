import { describe, expect, it } from 'vitest'
import { PDFArray, PDFDict, PDFDocument, PDFName, StandardFonts, type PDFWidgetAnnotation } from 'pdf-lib'
import { fillFields, flattenFields } from './buildPdfForm'
import { buildPdf } from './buildPdf'
import { allStreams, hex, openDoc, pageContent, pageRef } from './buildPdf.testUtils'
import { addStateDropdown, addYesNoCheckboxes } from './formPdf.testUtils'

async function formPdf() {
  const doc = await PDFDocument.create()
  const page = doc.addPage([400, 400])
  const form = doc.getForm()
  form.createTextField('name').addToPage(page, { x: 10, y: 300, width: 200, height: 20 })
  form.createCheckBox('agree').addToPage(page, { x: 10, y: 250, width: 15, height: 15 })
  const radio = form.createRadioGroup('color')
  radio.addOptionToPage('red', page, { x: 10, y: 200, width: 15, height: 15 })
  radio.addOptionToPage('blue', page, { x: 40, y: 200, width: 15, height: 15 })
  const drop = form.createDropdown('state')
  drop.addOptions(['NJ', 'NY'])
  drop.addToPage(page, { x: 10, y: 150, width: 100, height: 20 })
  return doc
}

const fill = async (values: Record<string, string | boolean>) => {
  const doc = await formPdf()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  fillFields(doc.getForm(), values, font)
  return doc.getForm()
}

describe('fillFields', () => {
  it('fills a text box', async () => {
    expect((await fill({ name: 'Jane' })).getTextField('name').getText()).toBe('Jane')
  })

  it('ticks and unticks a checkbox', async () => {
    expect((await fill({ agree: true })).getCheckBox('agree').isChecked()).toBe(true)
    expect((await fill({ agree: false })).getCheckBox('agree').isChecked()).toBe(false)
  })

  it('picks a radio button', async () => {
    expect((await fill({ color: 'blue' })).getRadioGroup('color').getSelected()).toBe('blue')
  })

  it('picks a radio button by its on-state name when the labels differ', async () => {
    const doc = await formPdf()
    const radio = doc.getForm().getRadioGroup('color')
    const onNames = radio.acroField.getOnValues().map(n => n.decodeText())
    const font = await doc.embedFont(StandardFonts.Helvetica)
    fillFields(doc.getForm(), { color: onNames[1] }, font)
    expect(radio.getSelected()).toBe('blue')
  })

  it('picks a dropdown choice', async () => {
    expect((await fill({ state: 'NY' })).getDropdown('state').getSelected()).toEqual(['NY'])
  })

  it('ignores unknown names and bad values', async () => {
    const form = await fill({ nope: 'x', color: 'green', state: 'ZZ' })
    expect(form.getRadioGroup('color').getSelected()).toBeUndefined()
  })

  it('does not fail on emoji in a text box', async () => {
    expect((await fill({ name: 'Hi 😀' })).getTextField('name').getText()).toBe('Hi ?')
  })

  it('keeps line breaks in a text box', async () => {
    expect((await fill({ name: 'Line one\nLine two\r\nthree' })).getTextField('name').getText())
      .toBe('Line one\nLine two\nthree')
  })

  it('sizes auto-size multi-line text so every line fits the box', async () => {
    const doc = await formPdf()
    const box = doc.getForm().createTextField('address')
    box.enableMultiline()
    box.addToPage(doc.getPage(0), { x: 10, y: 50, width: 300, height: 50 })
    const font = await doc.embedFont(StandardFonts.Helvetica)
    fillFields(doc.getForm(), { address: '12 Main St\nApt 4, Cherry Hill NJ' }, font)
    const size = Number(/([\d.]+) Tf/.exec(box.acroField.getDefaultAppearance() ?? '')?.[1])
    expect(size).toBeGreaterThan(4)
    expect(size).toBeLessThanOrEqual(12)
    expect(size * 1.2 * 2).toBeLessThanOrEqual(50)
  })

  it('leaves a multi-line box with its own font size alone', async () => {
    const doc = await formPdf()
    const box = doc.getForm().createTextField('notes')
    box.enableMultiline()
    box.addToPage(doc.getPage(0), { x: 10, y: 50, width: 300, height: 50 })
    box.setFontSize(9)
    const font = await doc.embedFont(StandardFonts.Helvetica)
    fillFields(doc.getForm(), { notes: 'a\nb' }, font)
    expect(box.acroField.getDefaultAppearance()).toMatch(/\b9 Tf/)
  })

  it('cuts text to the box’s letter limit instead of dropping it', async () => {
    const doc = await formPdf()
    doc.getForm().getTextField('name').setMaxLength(5)
    const font = await doc.embedFont(StandardFonts.Helvetica)
    fillFields(doc.getForm(), { name: 'Jane Sample' }, font)
    expect(doc.getForm().getTextField('name').getText()).toBe('Jane ')
  })
})

describe('flattenFields', () => {
  it('turns every box into plain drawing', async () => {
    const doc = await formPdf()
    const font = await doc.embedFont(StandardFonts.Helvetica)
    fillFields(doc.getForm(), { name: 'Jane', agree: true, color: 'red', state: 'NJ' }, font)
    flattenFields(doc.getForm())
    expect(doc.getForm().getFields()).toHaveLength(0)
    const saved = await PDFDocument.load(await doc.save())
    expect((pageContent(saved.getPage(0)).match(/ Do/g) ?? []).length).toBe(5)
  })

  it('skips a box it cannot flatten and keeps the rest', async () => {
    const doc = await formPdf()
    const page = doc.getPage(0)
    const widget = doc.getForm().getTextField('name').acroField.getWidgets()[0]
    widget.dict.delete(PDFName.of('P'))
    const annots = page.node.lookup(PDFName.of('Annots'), PDFArray)
    annots.remove(0)
    expect(() => flattenFields(doc.getForm())).not.toThrow()
    expect(doc.getForm().getFields().map(f => f.getName())).toEqual(['name'])
  })
})

describe('buildPdf with a form', () => {
  it('fills, flattens and keeps the typed value in the file', async () => {
    const src = await (await formPdf()).save()
    const out = await PDFDocument.load(
      await buildPdf(openDoc(src, [pageRef(0)], { fields: { name: 'Jane', agree: true } })),
    )
    expect(out.getForm().getFields()).toHaveLength(0)
    expect(allStreams(out)).toContain(hex('Jane'))
  })

  it('keeps typed lines in the saved file', async () => {
    const src = await (await formPdf()).save()
    const out = await PDFDocument.load(await buildPdf(openDoc(src, [pageRef(0)], { fields: { name: 'Apt 4\nMain St' } })))
    expect(allStreams(out)).toContain(hex('Apt 4 Main St'))
  })

  it('leaves out a suggestion still waiting for her check', async () => {
    const src = await (await formPdf()).save()
    const status = { name: { kind: 'review', value: 'Zelda', source: { kind: 'guess' } } } as const
    const out = await PDFDocument.load(await buildPdf(openDoc(src, [pageRef(0)], { fields: { agree: true }, status })))
    expect(allStreams(out)).not.toContain(hex('Zelda'))
  })
})

describe('checkbox groups and paired dropdowns', () => {
  async function groupDoc() {
    const doc = await PDFDocument.create()
    const page = doc.addPage([400, 800])
    await addYesNoCheckboxes(doc, page, 'married', 700)
    addStateDropdown(doc.getForm(), page, 'state', 500)
    const font = await doc.embedFont(StandardFonts.Helvetica)
    return { doc, form: doc.getForm(), font }
  }

  const state = (w: PDFWidgetAnnotation) => w.getAppearanceState()?.decodeText()
  const look = (w: PDFWidgetAnnotation, s: string) => (w.getAppearances()!.normal as PDFDict).get(PDFName.of(s))

  it('ticks only the box she picked in a Yes/No checkbox group', async () => {
    const { form, font } = await groupDoc()
    fillFields(form, { married: 'No' }, font)
    const box = form.getCheckBox('married')
    expect(box.acroField.dict.get(PDFName.of('V'))).toBe(PDFName.of('No'))
    expect(box.acroField.getWidgets().map(state)).toEqual(['Off', 'No'])
  })

  it('unticks a checkbox group when the answer is empty', async () => {
    const { form, font } = await groupDoc()
    fillFields(form, { married: 'No' }, font)
    fillFields(form, { married: '' }, font)
    expect(form.getCheckBox('married').acroField.getWidgets().map(state)).toEqual(['Off', 'Off'])
  })

  it('draws only the picked box when the file is saved', async () => {
    const { doc, form, font } = await groupDoc()
    fillFields(form, { married: 'No' }, font)
    const [yes, no] = form.getCheckBox('married').acroField.getWidgets()
    const yesOn = look(yes, 'Yes')
    const noOn = look(no, 'No')
    flattenFields(form)
    const drawn = doc.getPage(0).node.Resources()!.lookup(PDFName.of('XObject'), PDFDict).values()
    expect(drawn).toContain(noOn)
    expect(drawn).not.toContain(yesOn)
  })

  it('picks a dropdown choice by its saved value and shows its words', async () => {
    const { form, font } = await groupDoc()
    fillFields(form, { state: 'CA' }, font)
    expect(form.getDropdown('state').getSelected()).toEqual(['California'])
  })

  it('keeps the dropdown words in the saved file', async () => {
    const src = await (await groupDoc()).doc.save()
    const out = await PDFDocument.load(await buildPdf(openDoc(src, [pageRef(0)], { fields: { state: 'CA', married: 'No' } })))
    expect(out.getForm().getFields()).toHaveLength(0)
    expect(allStreams(out)).toContain(hex('California'))
  })
})
