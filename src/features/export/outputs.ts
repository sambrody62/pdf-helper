import { zipSync } from 'fflate'
import { fileName } from '../../shared/saveFile'
import type { PagePicture, PictureType } from './pageImages'
import { wordDocument } from './wordDoc'

export type SaveFormat = 'pdf' | 'png' | 'jpg' | 'docx'

export interface PageRenderer {
  count: number
  picture(index: number, type: PictureType): Promise<PagePicture>
  close(): void
}

export type OpenRenderer = (pdfBytes: Uint8Array) => Promise<PageRenderer>
export type OnProgress = (done: number, total: number) => void

export interface Output {
  blob: Blob
  name: string
}

const SUFFIX = '-filled'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

async function allPictures(r: PageRenderer, type: PictureType, onProgress: OnProgress): Promise<PagePicture[]> {
  const out: PagePicture[] = []
  for (let i = 0; i < r.count; i++) {
    out.push(await r.picture(i, type))
    onProgress(i + 1, r.count)
  }
  return out
}

/** The saved file's name, known before anything is made (so the "Save as" window can open first). */
export function outputName(format: SaveFormat, docName: string, pageCount: number): string {
  const severalPictures = (format === 'png' || format === 'jpg') && pageCount > 1
  return fileName(docName, SUFFIX, severalPictures ? 'zip' : format)
}

function picturesOutput(pictures: PagePicture[], docName: string, ext: 'png' | 'jpg'): Output {
  const type = ext === 'png' ? 'image/png' : 'image/jpeg'
  const name = outputName(ext, docName, pictures.length)
  if (pictures.length === 1) return { blob: new Blob([pictures[0].bytes], { type }), name }
  const base = fileName(docName, SUFFIX, ext).replace(/\.[^.]+$/, '')
  const files = Object.fromEntries(pictures.map((p, i) => [`${base}-page-${i + 1}.${ext}`, p.bytes]))
  // Pictures are already compressed; level 0 just stores them (fast).
  return { blob: new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }), name }
}

/** Turn the finished PDF into the file she picked. */
export async function makeOutput(
  format: SaveFormat,
  pdfBytes: Uint8Array,
  docName: string,
  open: OpenRenderer,
  onProgress: OnProgress = () => {},
): Promise<Output> {
  if (format === 'pdf') return { blob: new Blob([pdfBytes], { type: 'application/pdf' }), name: fileName(docName, SUFFIX, 'pdf') }
  const renderer = await open(pdfBytes)
  try {
    if (format === 'docx') {
      const pictures = await allPictures(renderer, 'image/jpeg', onProgress)
      return { blob: new Blob([await wordDocument(pictures)], { type: DOCX }), name: fileName(docName, SUFFIX, 'docx') }
    }
    const pictures = await allPictures(renderer, format === 'png' ? 'image/png' : 'image/jpeg', onProgress)
    return picturesOutput(pictures, docName, format)
  } finally {
    renderer.close()
  }
}
