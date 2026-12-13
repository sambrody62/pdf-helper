import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { PDFDocument as ForkDocument, PDFTextField } from '@cantoo/pdf-lib'
import { buildPdf } from './buildPdf'
import { allStreams, hex, openDoc, pageRef } from './buildPdf.testUtils'

const CASES = join(__dirname, '../../eval/cases')
const MC040 = join(CASES, 'ca-mc040-change-address/form.pdf')

// jsdom's Uint8Array is not Node's Buffer, so copy the bytes over.
const read = (path: string) => new Uint8Array(readFileSync(path))

/** Reads any sample, locked or not (stock pdf-lib can't read a locked file's pages). */
const probe = (bytes: Uint8Array) => ForkDocument.load(bytes, { password: '' })

async function allPages(bytes: Uint8Array) {
  const count = (await probe(bytes)).getPageCount()
  return Array.from({ length: count }, (_, i) => pageRef(i))
}

describe('buildPdf on a locked court form (MC-040, AES-256, no open password)', () => {
  it('builds a readable PDF with her answer written in', async () => {
    const bytes = read(MC040)
    const name = 'MC-040[0].Page1[0].StdP1Header_sf[0].CaseNumber[0].CaseNumber_ft[0]'
    const out = await buildPdf(openDoc(bytes, await allPages(bytes), { fields: { [name]: 'FL12345' } }))
    const saved = await PDFDocument.load(out)
    expect(saved.isEncrypted).toBe(false)
    expect(saved.getPageCount()).toBe(2)
    expect(allStreams(saved)).toMatch(new RegExp(`FL12345|${hex('FL12345')}`))
  })
})

describe('buildPdf on every public sample form', () => {
  const cases = readdirSync(CASES).filter(name => existsSync(join(CASES, name, 'form.pdf')))

  it.each(cases)('builds %s with a filled box', async name => {
    const bytes = read(join(CASES, name, 'form.pdf'))
    const src = await probe(bytes)
    const box = src.getForm().getFields().find(f => f instanceof PDFTextField)
    const fields = box ? { [box.getName()]: 'Sample' } : {}
    const out = await buildPdf(openDoc(bytes, await allPages(bytes), { fields }))
    const saved = await PDFDocument.load(out)
    expect(saved.getPageCount()).toBe(src.getPageCount())
  })
})
