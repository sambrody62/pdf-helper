import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { readAiFields, type AiField } from '../../src/features/ai/describeFields'

const pdfjsDir = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))

/** The boxes the app would give AI fill for this PDF: real form boxes, then blank lines. */
export async function listFields(pdfPath: string): Promise<AiField[]> {
  const data = new Uint8Array(await readFile(pdfPath))
  const task = getDocument({
    data,
    standardFontDataUrl: join(pdfjsDir, 'standard_fonts') + '/',
    verbosity: 0,
  })
  const pdf = (await task.promise) as unknown as PDFDocumentProxy
  try {
    return await readAiFields(pdf, Array.from({ length: pdf.numPages }, (_, i) => i))
  } finally {
    await task.destroy()
  }
}
