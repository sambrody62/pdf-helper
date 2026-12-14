import { describe, expect, it } from 'vitest'
import { PDFDocument, PDFHexString, PDFName } from 'pdf-lib'
import { PHOTO_LINES_KEY, decodePhotoLines, encodePhotoLines, photoRules, readPhotoLines } from './photoLines'
import { loadPdfjs } from './formPdf.testUtils'

const line = { x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }

describe('photo lines in a PDF', () => {
  it('round-trips each page’s lines through the words kept in the file', () => {
    expect(decodePhotoLines(encodePhotoLines([[line], []]))).toEqual([[line], []])
  })

  it('reads nothing from words that are not lines', () => {
    expect(decodePhotoLines('not json')).toEqual([])
    expect(decodePhotoLines('{"v":1,"pages":[[{"x1":"a"}]]}')).toEqual([[]])
    expect(decodePhotoLines(undefined)).toEqual([])
  })

  it('reads the lines a photo PDF carries, and none from any other PDF', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    const plain = await loadPdfjs(await doc.save())
    expect(await readPhotoLines(plain)).toEqual([])
    doc.getInfoDict().set(PDFName.of(PHOTO_LINES_KEY), PDFHexString.fromText(encodePhotoLines([[line]])))
    expect(await readPhotoLines(await loadPdfjs(await doc.save()))).toEqual([[line]])
  })
})

describe('photoRules', () => {
  it('turns page fractions into drawn lines in page units, y going up', () => {
    const [rule] = photoRules([line], 600, 800)
    expect(rule).toMatchObject({ x1: 60, x2: 300, y: 400 })
  })

  it('sizes the writing to the clear room over the line, between 8 and 14', () => {
    const size = (room: number) => photoRules([{ ...line, room }], 600, 800)[0].size
    expect(size(20 / 800)).toBeCloseTo(12, 6)
    expect(size(5 / 800)).toBe(8)
    expect(size(60 / 800)).toBe(14)
  })
})
