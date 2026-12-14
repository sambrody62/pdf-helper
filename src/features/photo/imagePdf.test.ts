import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { photoPdf } from './imagePdf'
import { tinyJpeg } from './jpeg.testutil'
import { loadPdfjs } from '../../shared/formPdf.testUtils'
import { readBlanks } from '../../shared/readBlanks'

const line = { x1: 0.2, x2: 0.7, y: 0.4, room: 0.03 }

describe('photoPdf', () => {
  it('makes one page per photo, each sized to its paper and filled by the picture', async () => {
    const bytes = await photoPdf([
      { jpeg: tinyJpeg(), aspect: 8.5 / 11, lines: [] },
      { jpeg: tinyJpeg(), aspect: 11 / 8.5, lines: [] },
    ])
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPages().map(p => [Math.round(p.getWidth()), Math.round(p.getHeight())])).toEqual([[612, 792], [792, 612]])
    const pdf = await loadPdfjs(bytes)
    const ops = await (await pdf.getPage(1)).getOperatorList()
    expect(ops.fnArray.length).toBeGreaterThan(0)
  })

  it('carries the lines found in each photo, so they open as blanks', async () => {
    const bytes = await photoPdf([{ jpeg: tinyJpeg(), aspect: 8.5 / 11, lines: [line] }])
    const fields = await readBlanks(await loadPdfjs(bytes))
    expect(fields).toHaveLength(1)
    expect(fields[0].box.x).toBeCloseTo(0.2, 3)
    expect(fields[0].box.y + fields[0].box.h).toBeCloseTo(0.4, 2)
  })
})
