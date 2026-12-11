// Small fillable PDFs for label tests, read back the way the app reads them.
import { PDFDocument, PDFHexString, PDFName, StandardFonts, type PDFFont, type PDFForm, type PDFPage } from 'pdf-lib'
import { readFormFields } from './formFields'
import { loadPdfjs } from './formPdf.testUtils'

export type Draw = (page: PDFPage, form: PDFForm, text: (s: string, x: number, y: number, size?: number) => void, font: PDFFont) => void

export async function build(draw: Draw) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([612, 792])
  const text = (s: string, x: number, y: number, size = 9) => page.drawText(s, { x, y, size, font })
  draw(page, doc.getForm(), text, font)
  return readFormFields(await loadPdfjs(await doc.save()))
}

export const box = (form: PDFForm, page: PDFPage, name: string, x: number, y: number, width: number, height = 14) => {
  const f = form.createTextField(name)
  f.addToPage(page, { x, y, width, height, borderWidth: 0 })
  return f
}

/** pdf.js reads the tooltip from the widget, so it goes there as well as on the field. */
export const tip = (f: ReturnType<PDFForm['createTextField']>, words: string) => {
  for (const d of [f.acroField.dict, ...f.acroField.getWidgets().map(w => w.dict)]) {
    d.set(PDFName.of('TU'), PDFHexString.fromText(words))
  }
}

export const tick =(form: PDFForm, page: PDFPage, name: string, x: number, y: number, size = 8) =>
  form.createCheckBox(name).addToPage(page, { x, y, width: size, height: size, borderWidth: 0 })

export const labels = (fields: { name: string; label: string }[]) => Object.fromEntries(fields.map(f => [f.name, f.label]))
