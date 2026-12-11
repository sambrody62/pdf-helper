import {
  Document, HorizontalPositionRelativeFrom, ImageRun, Packer, PageOrientation, Paragraph,
  VerticalPositionRelativeFrom,
} from 'docx'
import type { PagePicture } from './pageImages'

const twips = (pt: number) => Math.round(pt * 20)
const px = (pt: number) => (pt * 96) / 72

function pageSize({ widthPt, heightPt }: PagePicture) {
  const landscape = widthPt > heightPt
  // docx swaps width and height for landscape, so give it the short side as width.
  return landscape
    ? { width: twips(heightPt), height: twips(widthPt), orientation: PageOrientation.LANDSCAPE }
    : { width: twips(widthPt), height: twips(heightPt), orientation: PageOrientation.PORTRAIT }
}

function pageSection(p: PagePicture) {
  const image = new ImageRun({
    type: 'jpg',
    data: p.bytes,
    transformation: { width: px(p.widthPt), height: px(p.heightPt) },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
      behindDocument: true,
    },
  })
  return {
    properties: { page: { size: pageSize(p), margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 } } },
    children: [new Paragraph({ children: [image] })],
  }
}

/** A Word file with each page as one full-page JPEG picture. */
export async function wordDocument(pages: PagePicture[]): Promise<Uint8Array> {
  const doc = new Document({ sections: pages.map(pageSection) })
  return new Uint8Array(await Packer.toArrayBuffer(doc))
}
