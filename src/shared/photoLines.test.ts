import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { decodePhotoLines, decodePhotoNote, encodePhotoLines, photoRules, readPhotoInfo, readPhotoLines, readPhotoNote, writePhotoLines } from './photoLines'
import { IDENTITY, type Matrix } from './matrix'
import { loadPdfjs } from './formPdf.testUtils'

const line = { x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }

describe('photo lines in a PDF', () => {
  it('round-trips each page’s lines through the words kept in the file', () => {
    expect(decodePhotoLines(encodePhotoLines([[line], [], null]))).toEqual([[line], [], null])
  })

  it('reads nothing from words that are not lines', () => {
    expect(decodePhotoLines('not json')).toEqual([])
    expect(decodePhotoLines('{"v":1,"pages":[[{"x1":"a"}],7]}')).toEqual([[], null])
    expect(decodePhotoLines(undefined)).toEqual([])
  })

  it('reads the lines a photo PDF carries, and none from any other PDF', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    const plain = await loadPdfjs(await doc.save())
    expect(await readPhotoLines(plain)).toEqual([])
    writePhotoLines(doc, [[line]])
    expect(await readPhotoLines(await loadPdfjs(await doc.save()))).toEqual([[line]])
  })

  it('reads the note back with pdf-lib too, so a saved copy can carry it', async () => {
    const doc = await PDFDocument.create()
    expect(readPhotoNote(doc).pages).toEqual([])
    writePhotoLines(doc, [null, [line]])
    expect(readPhotoNote(await PDFDocument.load(await doc.save())).pages).toEqual([null, [line]])
  })
})

describe('what the AI read, kept with the lines', () => {
  const read = { lines: [{ label: 'Name', section: '', kind: 'text' as const, whose: 'hers' as const }], boxes: [] }

  it('round-trips each page’s reading; a page not read is null, and an old note has none', () => {
    expect(decodePhotoNote(encodePhotoLines([[line], [line]], [null, read]))).toEqual({ pages: [[line], [line]], read: [null, read] })
    expect(decodePhotoNote(encodePhotoLines([[line]]))).toEqual({ pages: [[line]], read: [] })
    expect(decodePhotoNote('{"v":1,"pages":[[]],"read":[{"lines":"x"},7]}')).toEqual({ pages: [[]], read: [null, null] })
  })

  it('keeps the reading in the PDF, read back by pdf.js and by pdf-lib', async () => {
    const doc = await PDFDocument.create()
    doc.addPage([612, 792])
    writePhotoLines(doc, [[line]], [read])
    const bytes = await doc.save()
    expect(await readPhotoInfo(await loadPdfjs(bytes.slice()))).toEqual({ pages: [[line]], read: [read] })
    expect(readPhotoNote(await PDFDocument.load(bytes))).toEqual({ pages: [[line]], read: [read] })
  })
})

describe('photoRules', () => {
  const VIEW = [0, 0, 600, 800]
  it('turns page fractions into drawn lines in page units, y going up', () => {
    const [rule] = photoRules([line], VIEW, IDENTITY)
    expect(rule).toMatchObject({ x1: 60, x2: 300, y: 400 })
  })

  it('follows the page as shown: turned upside down, a line moves and stays a line; turned on its side, it is no line to write on', () => {
    const flipped: Matrix = [-1, 0, 0, -1, 600, 800]
    expect(photoRules([{ ...line, y: 0.25 }], VIEW, flipped)[0]).toMatchObject({ x1: 300, x2: 540, y: 200 })
    expect(photoRules([line], VIEW, [0, 1, -1, 0, 800, 0])).toEqual([])
  })

  it('writes one size on a page: half the usual clear room over its lines, between 8 and 12', () => {
    const sizes = (rooms: number[]) => photoRules(rooms.map(r => ({ ...line, room: r / 800 })), VIEW, IDENTITY).map(r => r.size)
    expect(sizes([20])).toEqual([10])
    expect(sizes([5])).toEqual([8])
    expect(sizes([60])).toEqual([12])
    // Most lines have room for 12; a cramped one shrinks, a roomy one doesn't grow.
    expect(sizes([30, 30, 18, 40])).toEqual([12, 12, 9, 12])
    expect(sizes([20, 30, 40])).toEqual([10, 12, 12])
    // Lines set close together keep one small size, even where one has more room.
    expect(sizes([16, 16, 30])).toEqual([8, 8, 8])
  })
})
