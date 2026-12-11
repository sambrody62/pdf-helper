import { describe, it, expect, vi } from 'vitest'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { pageText } from './pageText'

describe('pageText', () => {
  it('reads each page of a PDF once, however often it is asked', async () => {
    const getTextContent = vi.fn(async () => ({ items: [], styles: {} }))
    const getPage = vi.fn(async () => ({ getTextContent }))
    const pdf = { getPage } as unknown as PDFDocumentProxy
    await pageText(pdf, 0)
    await pageText(pdf, 0)
    await pageText(pdf, 1)
    expect(getTextContent).toHaveBeenCalledTimes(2)
    expect(getPage.mock.calls).toEqual([[1], [2]])
  })
})
