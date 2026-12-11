import { describe, expect, it, vi } from 'vitest'
import { unzipSync } from 'fflate'
import { makeOutput, outputName, type PageRenderer } from './outputs'

const fakeRenderer = (count: number): PageRenderer => ({
  count,
  picture: vi.fn(async (i: number) => ({ bytes: new Uint8Array([i + 1]), widthPt: 612, heightPt: 792 })),
  close: vi.fn(),
})

const pdf = new Uint8Array([37, 80, 68, 70])
const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer())

describe('outputName', () => {
  it('knows the file name before anything is made', () => {
    expect(outputName('pdf', 'lease.pdf', 3)).toBe('lease-filled.pdf')
    expect(outputName('png', 'lease.pdf', 1)).toBe('lease-filled.png')
    expect(outputName('jpg', 'lease.pdf', 1)).toBe('lease-filled.jpg')
    expect(outputName('png', 'lease.pdf', 2)).toBe('lease-filled.zip')
    expect(outputName('docx', 'lease.pdf', 2)).toBe('lease-filled.docx')
  })
})

describe('makeOutput', () => {
  it('saves the PDF as is', async () => {
    const out = await makeOutput('pdf', pdf, 'lease.pdf', async () => fakeRenderer(1))
    expect(out.name).toBe('lease-filled.pdf')
    expect(out.blob.type).toBe('application/pdf')
    expect(await bytesOf(out.blob)).toEqual(pdf)
  })

  it('saves one picture when there is one page', async () => {
    const out = await makeOutput('png', pdf, 'lease.pdf', async () => fakeRenderer(1))
    expect(out.name).toBe('lease-filled.png')
    expect(out.blob.type).toBe('image/png')
    expect(await bytesOf(out.blob)).toEqual(new Uint8Array([1]))
  })

  it('zips the pictures when there are several pages, and reports progress', async () => {
    const r = fakeRenderer(3)
    const progress = vi.fn()
    const out = await makeOutput('jpg', pdf, 'lease.pdf', async () => r, progress)
    expect(out.name).toBe('lease-filled.zip')
    const files = unzipSync(await bytesOf(out.blob))
    expect(Object.keys(files)).toEqual(['lease-filled-page-1.jpg', 'lease-filled-page-2.jpg', 'lease-filled-page-3.jpg'])
    expect(files['lease-filled-page-3.jpg']).toEqual(new Uint8Array([3]))
    expect(r.picture).toHaveBeenCalledWith(0, 'image/jpeg')
    expect(progress).toHaveBeenLastCalledWith(3, 3)
    expect(r.close).toHaveBeenCalled()
  })

  it('makes a Word file', async () => {
    const out = await makeOutput('docx', pdf, 'lease.pdf', async () => fakeRenderer(2))
    expect(out.name).toBe('lease-filled.docx')
    expect(Object.keys(unzipSync(await bytesOf(out.blob)))).toContain('word/document.xml')
  })

  it('closes the page drawer even when a page fails', async () => {
    const r = fakeRenderer(2)
    r.picture = vi.fn().mockRejectedValue(new Error('boom'))
    await expect(makeOutput('png', pdf, 'a.pdf', async () => r)).rejects.toThrow()
    expect(r.close).toHaveBeenCalled()
  })
})
