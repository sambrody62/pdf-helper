import { describe, it, expect } from 'vitest'
import { PDFDocument, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb, type PDFPage } from 'pdf-lib'
import { findLines } from './blankRules'
import { loadPdfjs } from './formPdf.testUtils'

async function linesOf(draw: (page: PDFPage) => void) {
  const doc = await PDFDocument.create()
  draw(doc.addPage([600, 800]))
  const pdf = await loadPdfjs(await doc.save())
  return findLines(await (await pdf.getPage(1)).getOperatorList())
}

async function rulesOf(draw: (page: PDFPage) => void) {
  return (await linesOf(draw)).rules
}

const black = rgb(0, 0, 0)

describe('findLines', () => {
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

  it('skips light gray and white lines (dividers on statements and reports), keeps dark gray ones', async () => {
    const rules = await rulesOf(page => {
      page.drawRectangle({ x: 50, y: 700, width: 300, height: 0.5, color: rgb(0.8, 0.8, 0.8) })
      page.drawLine({ start: { x: 50, y: 650 }, end: { x: 350, y: 650 }, thickness: 1, color: rgb(0.87, 0.87, 0.87) })
      page.drawRectangle({ x: 50, y: 600, width: 300, height: 0.5, color: rgb(1, 1, 1) })
      page.drawLine({ start: { x: 50, y: 550 }, end: { x: 350, y: 550 }, thickness: 1, color: rgb(0.4, 0.4, 0.4) })
      page.drawRectangle({ x: 50, y: 500, width: 300, height: 0.5, color: rgb(0, 0, 0.5) })
      page.drawRectangle({ x: 50, y: 450, width: 300, height: 0.5, color: black, opacity: 0.1 })
      page.drawLine({ start: { x: 50, y: 400 }, end: { x: 350, y: 400 }, thickness: 1, color: black, opacity: 0.1 })
      page.drawRectangle({ x: 50, y: 350, width: 300, height: 0.5, color: black, opacity: 0.9 })
    })
    expect(rules.map(r => Math.round(r.y))).toEqual([550, 501, 351])
  })

  it('skips a piece of a table border that only touches the rest of the border end to end', async () => {
    const rules = await rulesOf(page => {
      page.drawRectangle({ x: 40, y: 565, width: 380, height: 0.5, color: black })
      page.drawRectangle({ x: 420, y: 565, width: 156, height: 0.5, color: black })
      page.drawRectangle({ x: 40, y: 565, width: 0.5, height: 100, color: black })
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

  it('gives the up-and-down lines too, so labels never reach across a table wall', async () => {
    const { walls } = await linesOf(page => {
      page.drawRectangle({ x: 138, y: 400, width: 0.5, height: 100, color: black })
      page.drawLine({ start: { x: 300, y: 400 }, end: { x: 300, y: 404 }, thickness: 1, color: black })
    })
    expect(walls).toHaveLength(1)
    expect(walls[0].x).toBeCloseTo(138.25)
    expect(walls[0].y1).toBeCloseTo(400)
    expect(walls[0].y2).toBeCloseTo(500)
  })
})
