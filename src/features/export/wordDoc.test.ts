import { describe, expect, it } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import { wordDocument } from './wordDoc'

let n = 0
const picture = (widthPt: number, heightPt: number) => ({ bytes: new Uint8Array([0xff, 0xd8, n++, 0xff, 0xd9]), widthPt, heightPt })

async function unpack(pages: ReturnType<typeof picture>[]) {
  const files = unzipSync(await wordDocument(pages))
  return { files, xml: strFromU8(files['word/document.xml']) }
}

describe('wordDocument', () => {
  it('makes one Word page per PDF page, each the same size as the PDF page', async () => {
    const { xml } = await unpack([picture(612, 792), picture(792, 612)])
    expect(xml).toMatch(/<w:pgSz w:w="12240" w:h="15840" w:orient="portrait"\/>/)
    expect(xml).toMatch(/<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"\/>/)
  })

  it('puts each page in as a picture filling the page', async () => {
    const { files, xml } = await unpack([picture(612, 792), picture(612, 792)])
    expect(Object.keys(files).filter(f => f.startsWith('word/media/'))).toHaveLength(2)
    // 612pt = 8.5in = 7772400 EMU
    expect(xml).toContain('cx="7772400" cy="10058400"')
    expect(xml).toContain('behindDoc="1"')
  })
})
