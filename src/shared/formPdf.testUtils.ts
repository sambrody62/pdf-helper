import { PDFDict, PDFHexString, PDFName, StandardFonts, type PDFDocument, type PDFForm, type PDFPage } from 'pdf-lib'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentProxy } from 'pdfjs-dist'

/** Open PDF bytes with the Node build of pdf.js. */
export const loadPdfjs = async (bytes: Uint8Array) =>
  (await pdfjs.getDocument({ data: bytes }).promise) as unknown as PDFDocumentProxy

function renameOnState(dict: PDFDict, to: string) {
  const ap = dict.lookup(PDFName.of('AP'), PDFDict)
  for (const key of ['N', 'D']) {
    const states = ap.lookupMaybe(PDFName.of(key), PDFDict)
    const on = states?.get(PDFName.of('Yes'))
    if (!states || !on) continue
    states.set(PDFName.of(to), on)
    states.delete(PDFName.of('Yes'))
  }
}

/**
 * Two checkboxes with one name and different on-values ("Yes" and "No"),
 * the way many Acrobat forms build a Yes/No pair. Words "Yes" and "No" sit right of them.
 */
export async function addYesNoCheckboxes(doc: PDFDocument, page: PDFPage, name: string, y: number) {
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const box = doc.getForm().createCheckBox(name)
  box.addToPage(page, { x: 100, y, width: 15, height: 15, borderWidth: 0 })
  box.addToPage(page, { x: 200, y, width: 15, height: 15, borderWidth: 0 })
  renameOnState(box.acroField.getWidgets()[1].dict, 'No')
  page.drawText('Yes', { x: 120, y: y + 3, size: 10, font })
  page.drawText('No', { x: 220, y: y + 3, size: 10, font })
  return box
}

/** A dropdown whose saved values differ from the words shown: CA → California. */
export function addStateDropdown(form: PDFForm, page: PDFPage, name: string, y: number) {
  const dd = form.createDropdown(name)
  dd.acroField.setOptions([
    { value: PDFHexString.fromText('NJ'), display: PDFHexString.fromText('New Jersey') },
    { value: PDFHexString.fromText('CA'), display: PDFHexString.fromText('California') },
  ])
  dd.addToPage(page, { x: 100, y, width: 150, height: 20, borderWidth: 0 })
  return dd
}
