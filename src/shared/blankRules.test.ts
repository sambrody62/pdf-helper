import { describe, it, expect } from 'vitest'
import { PDFDocument, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb, type PDFPage } from 'pdf-lib'
import { findRules } from './blankRules'
import { loadPdfjs } from './formPdf.testUtils'

async function rulesOf(draw: (page: PDFPage) => void) {
  const doc = await PDFDocument.create()
  draw(doc.addPage([600, 800]))
  const pdf = await loadPdfjs(await doc.save())
  return findRules(await (await pdf.getPage(1)).getOperatorList())
}

const black = rgb(0, 0, 0)

describe('findRules', () => {
  it('finds a thin filled bar, the way Word draws a blank line', async () => {
    const rules = await rulesOf(page => page.drawRectangle({ x: 160, y: 572, width: 80, height: 0.5, color: black }))
    expect(rules).toHaveLength(1)
    expect(rules[0].x1).toBeCloseTo(160)
    expect(rules[0].x2).toBeCloseTo(240)
    expect(rules[0].y).toBeCloseTo(572.5)
  })

  it('finds a drawn line and follows the page drawing offsets', async () => {
    const rules = await rulesOf(page => {
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(1, 0, 0, 1, 100, 50))
      page.drawLine({ start: { x: 0, y: 100 }, end: { x: 150, y: 100 }, thickness: 1, color: black })
      page.pushOperators(popGraphicsState())
      page.drawLine({ start: { x: 10, y: 20 }, end: { x: 60, y: 20 }, thickness: 1, color: black })
    })
    expect(rules.map(r => [Math.round(r.x1), Math.round(r.x2), Math.round(r.y)])).toEqual([[100, 250, 150], [10, 60, 20]])
  })

  it('skips table borders, short dashes and big boxes', async () => {
    const rules = await rulesOf(page => {
      page.drawLine({ start: { x: 50, y: 500 }, end: { x: 400, y: 500 }, thickness: 1, color: black })
      page.drawLine({ start: { x: 200, y: 450 }, end: { x: 200, y: 550 }, thickness: 1, color: black })
      page.drawRectangle({ x: 300, y: 300, width: 100, height: 2, color: black })
      page.drawRectangle({ x: 399, y: 280, width: 1, height: 40, color: black })
      page.drawLine({ start: { x: 50, y: 100 }, end: { x: 58, y: 100 }, thickness: 1, color: black })
      page.drawRectangle({ x: 50, y: 600, width: 200, height: 40, borderColor: black, borderWidth: 1 })
    })
    expect(rules).toEqual([])
  })

  it('joins bars that touch end to end into one line', async () => {
    const rules = await rulesOf(page => {
      page.drawRectangle({ x: 100, y: 200, width: 40, height: 0.5, color: black })
      page.drawRectangle({ x: 140.5, y: 200, width: 40, height: 0.5, color: black })
    })
    expect(rules).toHaveLength(1)
    expect(rules[0].x2).toBeCloseTo(180.5)
  })
})
