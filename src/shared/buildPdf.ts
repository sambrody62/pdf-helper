import { PDFDocument, StandardFonts, degrees } from 'pdf-lib'
import { displaySize, drawOverlays, frameOf, makeDrawKit } from './buildPdfOverlays'
import { blankTexts } from './buildPdfBlanks'
import { fillFields, flattenFields } from './buildPdfForm'
import { isBlankName } from './blankLines'
import { readPhotoNote, writePhotoLines } from './photoLines'
import { unlockPdf } from './unlockPdf'
import type { FieldValues, OpenDoc } from './types'

/** Answers for the PDF's real form boxes (blank lines are drawn, not filled). */
const realFieldValues = (values: FieldValues): FieldValues =>
  Object.fromEntries(Object.entries(values).filter(([name]) => !isBlankName(name)))

/** pdf-lib can't read a locked file's parts, so a locked one is unlocked first. */
async function loadSource(bytes: Uint8Array): Promise<PDFDocument> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true })
  return src.isEncrypted ? PDFDocument.load(await unlockPdf(bytes)) : src
}

async function filledSource(doc: OpenDoc): Promise<PDFDocument> {
  const src = await loadSource(doc.bytes)
  const form = src.getForm()
  if (form.getFields().length === 0) return src
  const font = await src.embedFont(StandardFonts.Helvetica)
  fillFields(form, realFieldValues(doc.fields), font)
  flattenFields(form)
  return src
}

/**
 * The finished PDF: form boxes filled and flattened, answers written on blank
 * lines, pages in her order (deleted ones gone), her marks drawn on, and her turns applied.
 */
export async function buildPdf(doc: OpenDoc): Promise<Uint8Array> {
  const src = await filledSource(doc)
  const out = await PDFDocument.create()
  const copies = await out.copyPages(src, doc.pages.map(p => p.source))
  const kit = makeDrawKit(out, await out.embedFont(StandardFonts.Helvetica))
  for (const [i, ref] of doc.pages.entries()) {
    const page = out.addPage(copies[i])
    const blanks = blankTexts(doc.fields, ref.source, ref.id, displaySize(frameOf(page)), kit)
    await drawOverlays(page, [...blanks, ...doc.overlays.filter(o => o.pageId === ref.id)], kit)
    page.setRotation(degrees((page.getRotation().angle + ref.rotation) % 360))
  }
  // Photo pages keep their lines and what the AI read on them, so a saved copy can be opened and filled on.
  const photo = readPhotoNote(src)
  const read = (source: number) => doc.photoRead?.[source] ?? photo.read[source] ?? null
  if (photo.pages.length) writePhotoLines(out, doc.pages.map(p => photo.pages[p.source] ?? null), doc.pages.map(p => read(p.source)))
  return out.save()
}
