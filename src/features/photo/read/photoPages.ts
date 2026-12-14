// The photo pages of the open PDF that the AI has not read yet, each with its lines and the picture
// it holds (the straightened JPEG the photo steps put in, found again with pdf-lib).
import { PDFDict, PDFName, PDFRawStream, PDFDocument, type PDFPage } from 'pdf-lib'
import { readPhotoNote, type PhotoLine } from '../../../shared/photoLines'
import type { PageRead } from '../../../shared/photoRead'

export interface PageToRead { source: number; lines: PhotoLine[]; jpeg: Uint8Array }

const JPEG = PDFName.of('DCTDecode')

/** The biggest JPEG picture drawn on the page (a photo page has one); null when there is none. */
function pageJpeg(page: PDFPage): Uint8Array | null {
  const pictures = page.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict)
  let best: Uint8Array | null = null
  for (const [, ref] of pictures?.entries() ?? []) {
    const stream = page.doc.context.lookup(ref)
    if (!(stream instanceof PDFRawStream) || stream.dict.get(PDFName.of('Filter')) !== JPEG) continue
    if (!best || stream.contents.length > best.length) best = stream.contents
  }
  return best
}

/**
 * Photo pages with lines and no reading (this visit's `readings`, or one the file carries), in page order.
 * `kept`: the pages still in her document (by original index); a page she deleted is never sent.
 */
export async function pagesToRead(bytes: Uint8Array, readings?: Record<number, PageRead>, kept?: number[]): Promise<PageToRead[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })
  const note = readPhotoNote(doc)
  return note.pages.flatMap((lines, source) => {
    if (!lines?.length || readings?.[source] || note.read[source] || source >= doc.getPageCount()) return []
    if (kept && !kept.includes(source)) return []
    const jpeg = pageJpeg(doc.getPage(source))
    return jpeg ? [{ source, lines, jpeg }] : []
  })
}
