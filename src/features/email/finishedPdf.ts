import type { OpenDoc } from '../../shared/types'
import { buildPdf } from '../../shared/buildPdf'
import { EmailError } from './errors'

/** The finished PDF (filled, signed, pages rearranged) to attach. */
export async function finishedPdf(doc: OpenDoc): Promise<Uint8Array> {
  try {
    return await buildPdf(doc)
  } catch {
    // buildPdf failed on this file (pdf-lib parse/encode error).
    throw new EmailError('noPdf')
  }
}
