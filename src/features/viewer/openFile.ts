import { loadPdf } from '../../shared/pdfjs'

export const MESSAGES = {
  notPdf: 'This file is not a PDF or a picture. Please pick a PDF, or a JPG or PNG picture.',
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

const startsWith = (bytes: Uint8Array, at: number, sig: string | number[]) =>
  Array.from(typeof sig === 'string' ? new TextEncoder().encode(sig) : sig).every((b, i) => bytes[at + i] === b)

/** True for a JPG, PNG, WebP or HEIC picture, known by its first bytes, not its name. */
export async function isPictureFile(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  return startsWith(head, 0, [0xff, 0xd8, 0xff]) || startsWith(head, 0, [0x89, 0x50, 0x4e, 0x47])
    || (startsWith(head, 0, 'RIFF') && startsWith(head, 8, 'WEBP'))
    || (startsWith(head, 4, 'ftyp') && ['heic', 'heix', 'mif1', 'msf1'].some(b => startsWith(head, 8, b)))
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
