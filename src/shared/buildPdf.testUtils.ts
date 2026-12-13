import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, type PDFPage } from 'pdf-lib'
import { unzlibSync } from 'fflate'
import type { OpenDoc, Overlay, PageRef } from './types'

/** 1×1 transparent-ish PNG. */
export const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/** A PDF whose pages are labelled with their 1-based number via their width (100 + n). */
export async function numberedPdf(count: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (let i = 1; i <= count; i++) doc.addPage([100 + i, 500])
  return doc.save()
}

export function openDoc(bytes: Uint8Array, pages: PageRef[], extra: Partial<OpenDoc> = {}): OpenDoc {
  return { name: 'test.pdf', bytes, pages, overlays: [], fields: {}, askedFields: [], laterFields: [], status: {}, ...extra }
}

export function pageRef(source: number, rotation: PageRef['rotation'] = 0, id = `p${source}`): PageRef {
  return { id, source, rotation }
}

export function overlay(o: Partial<Overlay> & Pick<Overlay, 'kind'>): Overlay {
  return { id: 'o1', pageId: 'p0', box: { x: 0.1, y: 0.1, w: 0.2, h: 0.05 }, text: 'Hi', fontSize: 0.02, dataUrl: TINY_PNG, ...o } as unknown as Overlay
}

function decode(stream: PDFRawStream): string {
  const filter = stream.dict.get(PDFName.of('Filter'))
  const raw = filter === PDFName.of('FlateDecode') ? unzlibSync(stream.contents) : stream.contents
  return new TextDecoder('latin1').decode(raw)
}

/** All of a page's content stream operators as text. */
export function pageContent(page: PDFPage): string {
  const contents = page.node.get(PDFName.of('Contents'))
  const refs = contents instanceof PDFArray ? contents.asArray() : [contents]
  return refs
    .map(r => page.doc.context.lookup(r as PDFRef))
    .filter((s): s is PDFRawStream => s instanceof PDFRawStream)
    .map(decode)
    .join('\n')
}

/** Every stream in the file, decoded, joined (for finding flattened text). */
export function allStreams(doc: PDFDocument): string {
  return doc.context
    .enumerateIndirectObjects()
    .map(([, obj]) => obj)
    .filter((s): s is PDFRawStream => s instanceof PDFRawStream)
    .map(decode)
    .join('\n')
}

export const hex = (s: string) => Array.from(s, c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase()
