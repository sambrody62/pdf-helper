import { loadPdf } from '../../shared/pdfjs'

export const MESSAGES = {
  notPdf: "This file is not a PDF. Please pick a file that ends in .pdf.",
  password: 'This PDF is locked with a password, so it can’t be opened here. Please use a copy without a password.',
  broken: 'This PDF is broken and can’t be opened. Please try a new copy of the file.',
}

export type OpenResult =
  | { ok: true; name: string; bytes: Uint8Array; pageCount: number }
  | { ok: false; message: string }

/** True if "%PDF-" shows up near the start (readers allow a little junk first). */
export function looksLikePdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024))
  return head.includes('%PDF-')
}

/** Plain words for a pdf.js loading error. */
export function openErrorMessage(err: unknown): string {
  const name = (err as { name?: string } | null | undefined)?.name
  return name === 'PasswordException' ? MESSAGES.password : MESSAGES.broken
}

/** Read a picked file and check it opens. Never throws. */
export async function readPdfFile(file: File): Promise<OpenResult> {
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return { ok: false, message: MESSAGES.broken }
  }
  if (!looksLikePdf(bytes)) return { ok: false, message: MESSAGES.notPdf }
  const task = loadPdf(bytes)
  try {
    const pdf = await task.promise
    return { ok: true, name: file.name, bytes, pageCount: pdf.numPages }
  } catch (e) {
    return { ok: false, message: openErrorMessage(e) }
  } finally {
    void task.destroy()
  }
}
