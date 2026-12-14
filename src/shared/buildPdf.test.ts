import { describe, expect, it } from 'vitest'
import { PDFDocument, PDFName, degrees } from 'pdf-lib'
import { buildPdf } from './buildPdf'
import { readPhotoNote, writePhotoLines } from './photoLines'
import { overlayForTool } from './overlayForTool'
import { TINY_PNG, hex, numberedPdf, openDoc, overlay, pageContent, pageRef } from './buildPdf.testUtils'

const widths = async (bytes: Uint8Array) =>
  (await PDFDocument.load(bytes)).getPages().map(p => p.getWidth() - 100)

describe('buildPdf pages', () => {
  it('keeps pages in the order she chose and drops deleted ones', async () => {
    const src = await numberedPdf(4)
    const out = await buildPdf(openDoc(src, [pageRef(2), pageRef(0), pageRef(3)]))
    expect(await widths(out)).toEqual([3, 1, 4])
  })

  it('adds her turn on top of the page’s own rotation', async () => {
    const d = await PDFDocument.create()
    d.addPage([200, 300])
    d.addPage([200, 300]).setRotation(degrees(90))
    const src = await d.save()
    const out = await PDFDocument.load(await buildPdf(openDoc(src, [pageRef(0, 90), pageRef(1, 270)])))
    expect(out.getPages().map(p => p.getRotation().angle)).toEqual([90, 0])
  })
})

describe('buildPdf overlays', () => {
  it('writes typed text where she put it', async () => {
    const d = await PDFDocument.create()
    d.addPage([200, 400])
    const doc = openDoc(await d.save(), [pageRef(0)], {
      overlays: [overlay({ kind: 'text', text: 'Hello', fontSize: 0.05, box: { x: 0.1, y: 0.5, w: 0.5, h: 0.07 } })],
    })
    const page = (await PDFDocument.load(await buildPdf(doc))).getPage(0)
    const ops = pageContent(page)
    expect(ops).toContain(`<${hex('Hello')}> Tj`)
    // size 0.05 * 400 = 20; baseline 200 + 0.95*20 = 219 from top → y = 181
    expect(ops).toMatch(/1 0 0 1 20 181 Tm/)
    expect(ops).toMatch(/ 20 Tf/)
  })

  it('writes a placed date into the finished PDF', async () => {
    const src = await numberedPdf(1)
    const date = overlayForTool({ kind: 'date' }, 'p0', 0.2, 0.3, 0.2, new Date(2026, 11, 11))!
    const page = (await PDFDocument.load(await buildPdf(openDoc(src, [pageRef(0)], { overlays: [date] })))).getPage(0)
    expect(pageContent(page)).toContain(`<${hex('12/11/2026')}> Tj`)
  })

  it('does not fail on letters the font cannot draw, like emoji', async () => {
    const src = await numberedPdf(1)
    const doc = openDoc(src, [pageRef(0)], { overlays: [overlay({ kind: 'text', text: 'Hi 😀 there ✓' })] })
    const page = (await PDFDocument.load(await buildPdf(doc))).getPage(0)
    expect(pageContent(page)).toContain(hex('Hi ? there ?'))
  })

  it('draws a checkmark as lines', async () => {
    const src = await numberedPdf(1)
    const doc = openDoc(src, [pageRef(0)], { overlays: [overlay({ kind: 'check' })] })
    const ops = pageContent((await PDFDocument.load(await buildPdf(doc))).getPage(0))
    expect((ops.match(/ l\n/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('puts the signature picture into the file', async () => {
    const src = await numberedPdf(1)
    const doc = openDoc(src, [pageRef(0)], { overlays: [overlay({ kind: 'signature', dataUrl: TINY_PNG })] })
    const page = (await PDFDocument.load(await buildPdf(doc))).getPage(0)
    const xobjects = page.node.Resources()?.lookup(PDFName.of('XObject'))
    expect(xobjects?.toString()).toMatch(/Image/)
    expect(pageContent(page)).toMatch(/ Do/)
  })

  it('skips marks on deleted pages', async () => {
    const src = await numberedPdf(2)
    const doc = openDoc(src, [pageRef(1)], { overlays: [overlay({ kind: 'text', text: 'Gone', pageId: 'p0' })] })
    const page = (await PDFDocument.load(await buildPdf(doc))).getPage(0)
    expect(pageContent(page)).not.toContain(hex('Gone'))
  })

  it('lands marks where she saw them on a page that was already turned', async () => {
    const d = await PDFDocument.create()
    d.addPage([200, 400]).setRotation(degrees(90)) // shown 400 wide, 200 tall
    const doc = openDoc(await d.save(), [pageRef(0, 90)], {
      overlays: [overlay({ kind: 'signature', box: { x: 0, y: 0.5, w: 0.25, h: 0.5 } })],
    })
    const ops = pageContent((await PDFDocument.load(await buildPdf(doc))).getPage(0))
    // bottom-left of the box as seen = (0, 200) → PDF (200, 0), turned 90°
    expect(ops).toMatch(/1 0 0 1 200 0 cm\n0\.0+\d* 1 -1 0\.0+\d* 0 0 cm\n100 0 0 100 0 0 cm/)
  })

  it('accounts for a crop box that does not start at zero', async () => {
    const d = await PDFDocument.create()
    const p = d.addPage([600, 800])
    p.setCropBox(50, 100, 200, 400)
    const doc = openDoc(await d.save(), [pageRef(0)], {
      overlays: [overlay({ kind: 'signature', box: { x: 0.5, y: 0.5, w: 0.25, h: 0.25 } })],
    })
    const ops = pageContent((await PDFDocument.load(await buildPdf(doc))).getPage(0))
    // box bottom-left as seen = (100, 300) of 200×400 → PDF (150, 100+100)
    expect(ops).toMatch(/1 0 0 1 150 200 cm/)
  })

  it('carries the lines found in photo pages into the saved copy, in her page order', async () => {
    const d = await PDFDocument.create()
    for (let i = 0; i < 3; i++) d.addPage([200, 300])
    const line = (y: number) => ({ x1: 0.1, x2: 0.5, y, room: 0.03 })
    writePhotoLines(d, [[line(0.1)], [line(0.2)], [line(0.3)]])
    const out = await PDFDocument.load(await buildPdf(openDoc(await d.save(), [pageRef(2), pageRef(0, 180)])))
    expect(readPhotoNote(out)).toEqual({ pages: [[line(0.3)], [line(0.1)]], read: [] })
  })

  it('carries what the AI read too: this session’s reading first, else the one the file had, in her page order', async () => {
    const d = await PDFDocument.create()
    for (let i = 0; i < 3; i++) d.addPage([200, 300])
    const line = { x1: 0.1, x2: 0.5, y: 0.2, room: 0.03 }
    const read = (label: string) => ({ lines: [{ label, section: '', kind: 'text' as const, whose: 'hers' as const }], boxes: [] })
    writePhotoLines(d, [[line], [line], [line]], [read('old 0'), null, read('old 2')])
    const doc = openDoc(await d.save(), [pageRef(2), pageRef(1), pageRef(0)], { photoRead: { 0: read('new 0'), 1: read('new 1') } })
    const out = await PDFDocument.load(await buildPdf(doc))
    expect(readPhotoNote(out).read).toEqual([read('old 2'), read('new 1'), read('new 0')])
  })

  it('adds no note to a PDF that had none', async () => {
    const out = await PDFDocument.load(await buildPdf(openDoc(await numberedPdf(2), [pageRef(0)])))
    expect(readPhotoNote(out)).toEqual({ pages: [], read: [] })
  })
})
