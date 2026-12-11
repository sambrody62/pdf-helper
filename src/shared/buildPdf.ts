import { PDFDocument, StandardFonts, degrees } from 'pdf-lib'
import { drawOverlays, makeDrawKit } from './buildPdfOverlays'
import { fillFields, flattenFields } from './buildPdfForm'
import type { OpenDoc } from './types'

async function filledSource(doc: OpenDoc): Promise<PDFDocument> {
  const src = await PDFDocument.load(doc.bytes, { ignoreEncryption: true })
  const form = src.getForm()
  if (form.getFields().length === 0) return src
  const font = await src.embedFont(StandardFonts.Helvetica)
  fillFields(form, doc.fields, font)
  flattenFields(form)
  return src
}

/**
 * The finished PDF: form boxes filled and flattened, pages in her order
 * (deleted ones gone), her marks drawn on, and her turns applied.
 */
export async function buildPdf(doc: OpenDoc): Promise<Uint8Array> {
  const src = await filledSource(doc)
  const out = await PDFDocument.create()
  const copies = await out.copyPages(src, doc.pages.map(p => p.source))
  const kit = makeDrawKit(out, await out.embedFont(StandardFonts.Helvetica))
  for (const [i, ref] of doc.pages.entries()) {
    const page = out.addPage(copies[i])
    await drawOverlays(page, doc.overlays.filter(o => o.pageId === ref.id), kit)
    page.setRotation(degrees((page.getRotation().angle + ref.rotation) % 360))
  }
  return out.save()
}
