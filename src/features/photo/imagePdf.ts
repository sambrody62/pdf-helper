import { PDFDocument } from 'pdf-lib'
import { writePhotoLines, type PhotoLine } from '../../shared/photoLines'

/** One straightened photo: its JPEG, its paper's shape (width / height) and the blank lines found in it. */
export interface PhotoPage { jpeg: Uint8Array; aspect: number; lines: PhotoLine[] }

/** A page's short side, in PDF units: Letter's 8.5 inches. */
const SHORT = 612

/** A PDF with one page per photo, each the paper's shape with the picture filling it; the lines travel in the file. */
export async function photoPdf(pages: PhotoPage[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (const { jpeg, aspect } of pages) {
    const image = await doc.embedJpg(jpeg)
    const size: [number, number] = aspect <= 1 ? [SHORT, SHORT / aspect] : [SHORT * aspect, SHORT]
    const page = doc.addPage(size)
    page.drawImage(image, { x: 0, y: 0, width: size[0], height: size[1] })
  }
  writePhotoLines(doc, pages.map(p => p.lines))
  return doc.save()
}
