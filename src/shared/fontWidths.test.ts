import { describe, it, expect } from 'vitest'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { emWidth } from './fontWidths'

describe('emWidth', () => {
  it('matches the real Helvetica and Times widths', async () => {
    const doc = await PDFDocument.create()
    const helv = await doc.embedFont(StandardFonts.Helvetica)
    const times = await doc.embedFont(StandardFonts.TimesRoman)
    // Letter by letter: pdf-lib's own total adds kerning, which drawn text doesn't use.
    const sum = (font: typeof helv, s: string) => Array.from(s).reduce((n, c) => n + font.widthOfTextAtSize(c, 1), 0)
    const text = 'Petitioner/Joint Petitioner A: ______ , 20 ___ (Case No.)'
    expect(emWidth(text, 'sans-serif')).toBeCloseTo(sum(helv, text), 3)
    expect(emWidth(text, 'serif')).toBeCloseTo(sum(times, text), 3)
  })

  it('gives every letter the same width in a fixed-width font', () => {
    expect(emWidth('iii', 'monospace')).toBeCloseTo(emWidth('WWW', 'monospace'))
  })

  it('still gives letters outside plain English a width', () => {
    expect(emWidth('ñé', 'sans-serif')).toBeGreaterThan(0.5)
  })
})
