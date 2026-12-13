import type { PDFContext, PDFObject } from '@cantoo/pdf-lib'

/**
 * Leftovers the decrypting load keeps: the old lock settings (a Standard
 * security dict with /O and /U), the old cross-reference streams (which point
 * back at the lock), and objects it could not read. pdf-lib 1.17 would see the
 * first two and treat the copy as locked again.
 */
function isLeftover(lib: typeof import('@cantoo/pdf-lib'), obj: PDFObject): boolean {
  if (obj instanceof lib.PDFInvalidObject) return true
  const dict = obj instanceof lib.PDFDict ? obj : obj instanceof lib.PDFStream ? obj.dict : undefined
  if (!dict) return false
  const type = dict.get(lib.PDFName.of('Type'))
  const lock = dict.get(lib.PDFName.of('Filter')) === lib.PDFName.of('Standard')
    && dict.has(lib.PDFName.of('O')) && dict.has(lib.PDFName.of('U'))
  return type === lib.PDFName.of('XRef') || lock
}

function dropLeftovers(lib: typeof import('@cantoo/pdf-lib'), context: PDFContext) {
  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (isLeftover(lib, obj)) context.delete(ref)
  }
}

/**
 * A plain copy of a PDF that is locked against changes but opens without a
 * password (common for court forms). pdf-lib 1.17 can't decrypt, so the
 * cantoo fork does it; it loads only when a locked file needs it.
 */
export async function unlockPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const lib = await import('@cantoo/pdf-lib')
  const doc = await lib.PDFDocument.load(bytes, { password: '' })
  dropLeftovers(lib, doc.context)
  return doc.save({ useObjectStreams: false })
}
