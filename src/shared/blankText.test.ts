import { describe, it, expect } from 'vitest'
import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib'
import { splitText } from './blankText'
import { loadPdfjs } from './formPdf.testUtils'

/** Width the way a PDF viewer lays it out: letter by letter, no kerning. */
const width = (font: PDFFont, s: string, size: number) =>
  Array.from(s).reduce((n, c) => n + font.widthOfTextAtSize(c, size), 0)

async function textOf(draw: (page: ReturnType<PDFDocument['addPage']>, fonts: Record<string, PDFFont>) => void) {
  const doc = await PDFDocument.create()
  const fonts = {
    helv: await doc.embedFont(StandardFonts.Helvetica),
    times: await doc.embedFont(StandardFonts.TimesRoman),
  }
  const page = doc.addPage([600, 800])
  draw(page, fonts)
  const pdf = await loadPdfjs(await doc.save())
  const content = await (await pdf.getPage(1)).getTextContent()
  return { ...splitText(content.items, content.styles), fonts }
}

describe('splitText', () => {
  for (const name of ['helv', 'times'] as const) {
    it(`finds the line after a label in the same piece of text (${name})`, async () => {
      const label = 'Petitioner/Joint Petitioner A: '
      const { runs, words, fonts } = await textOf((page, f) =>
        page.drawText(`${label}______________`, { x: 50, y: 700, size: 12, font: f[name] }))
      const start = 50 + width(fonts[name], label, 12)
      const end = start + width(fonts[name], '______________', 12)
      expect(runs).toHaveLength(1)
      expect(runs[0].x1).toBeCloseTo(start, 0)
      expect(runs[0].x2).toBeCloseTo(end, 0)
      expect(runs[0].y).toBeCloseTo(700, 1)
      expect(runs[0].size).toBeCloseTo(12, 1)
      expect(words.map(w => w.str.trim())).toEqual(['Petitioner/Joint Petitioner A:'])
      expect(words[0].x2).toBeCloseTo(50 + width(fonts[name], label, 12), 0)
    })
  }

  it('finds several lines in one sentence, short ones too', async () => {
    const line = '______ , 20 ___ , affects real estate in ________ county'
    const { runs, words, fonts } = await textOf((page, f) => page.drawText(line, { x: 60, y: 300, size: 10, font: f.times }))
    expect(runs.map(r => r.str.length)).toEqual([6, 3, 8])
    const at = (i: number) => 60 + width(fonts.times, line.slice(0, i), 10)
    expect(runs[1].x1).toBeCloseTo(at(line.indexOf('___ , affects')), 0)
    expect(runs[2].x2).toBeCloseTo(at(line.indexOf(' county')), 0)
    expect(words.map(w => w.str.trim())).toEqual([', 20', ', affects real estate in', 'county'])
  })

  it('joins a line split over two pieces of text on the same baseline', async () => {
    const { runs, fonts } = await textOf((page, f) => {
      page.drawText('Name: _____', { x: 50, y: 500, size: 12, font: f.helv })
      page.drawText('_______', { x: 50 + width(f.helv, 'Name: _____', 12), y: 500, size: 12, font: f.helv })
    })
    expect(runs).toHaveLength(1)
    expect(runs[0].x2).toBeCloseTo(50 + width(fonts.helv, 'Name: ____________', 12), 0)
  })

  it('ignores one or two underscores', async () => {
    const { runs } = await textOf((page, f) => page.drawText('snake_case and a__b', { x: 50, y: 500, size: 12, font: f.helv }))
    expect(runs).toEqual([])
  })
})
