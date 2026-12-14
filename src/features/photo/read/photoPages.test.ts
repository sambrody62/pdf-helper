// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { writePhotoLines } from '../../../shared/photoLines'
import { photoPdf } from '../imagePdf'
import { tinyJpeg } from '../jpeg.testutil'
import { pagesToRead } from './photoPages'

const line = { x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }
const read = { lines: [null], boxes: [] }

describe('pagesToRead', () => {
  it('gives each photo page not read yet, with its lines and the picture it holds', async () => {
    const bytes = await photoPdf([{ jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }, { jpeg: tinyJpeg(), aspect: 0.77, lines: [] }])
    const pages = await pagesToRead(bytes)
    expect(pages.map(p => [p.source, p.lines])).toEqual([[0, [line]]])
    expect([...pages[0].jpeg]).toEqual([...tinyJpeg()])
  })

  it('skips pages read this visit or read before (the reading in the file)', async () => {
    const bytes = await photoPdf([{ jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }, { jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }])
    expect((await pagesToRead(bytes, { 0: read })).map(p => p.source)).toEqual([1])
    const doc = await PDFDocument.load(bytes)
    writePhotoLines(doc, [[line], [line]], [null, read])
    expect((await pagesToRead(await doc.save())).map(p => p.source)).toEqual([0])
  })

  it('never sends a photo page she deleted', async () => {
    const bytes = await photoPdf([{ jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }, { jpeg: tinyJpeg(), aspect: 0.77, lines: [line] }])
    expect((await pagesToRead(bytes, undefined, [1])).map(p => p.source)).toEqual([1])
  })

  it('finds nothing to read in a PDF with no photo pages, or a photo note but no picture', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    expect(await pagesToRead(await doc.save())).toEqual([])
    writePhotoLines(doc, [[line]])
    expect(await pagesToRead(await doc.save())).toEqual([])
  })
})
