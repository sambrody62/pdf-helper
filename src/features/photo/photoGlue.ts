// Browser-only glue between pictures, video, canvases and the pure photo
// functions. jsdom can't draw, so tests mock this module; keep it thin.
// Everything stays on this device: nothing here sends the photo anywhere.
import type { PhotoPage } from './imagePdf'
import type { Img, Quad } from './homography'
import { straightenPixels } from './straighten'

/** A photo's pixels (long side capped) and a picture of them to show. */
export interface Photo { img: Img; url: string }

/** Photos are shrunk to this long side first: plenty for a page, and quick on a Chromebook. */
const MAX_PHOTO = 2400
/** Long side of the flat page. About 180 dots per inch on Letter. */
const MAX_PAGE = 2000
const JPEG_QUALITY = 0.85

function toPhoto(source: CanvasImageSource, w: number, h: number): Photo | null {
  const scale = Math.min(1, MAX_PHOTO / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx || !canvas.width || !canvas.height) return null
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { img: { data, width: canvas.width, height: canvas.height }, url: canvas.toDataURL('image/jpeg', 0.8) }
}

/** The picture in a file, turned the way the camera held it; null when this browser can't read it (HEIC on Chrome). */
export async function fileToPhoto(file: File): Promise<Photo | null> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return null // Not a picture this browser can read.
  }
  const photo = toPhoto(bitmap, bitmap.width, bitmap.height)
  bitmap.close()
  return photo
}

/** What the camera shows right now. */
export function videoToPhoto(video: HTMLVideoElement): Photo | null {
  return video.videoWidth && video.videoHeight ? toPhoto(video, video.videoWidth, video.videoHeight) : null
}

/** The page inside `quad`, flattened, whitened and saved as a JPEG, with its blank lines. */
export async function straighten(photo: Photo, quad: Quad): Promise<PhotoPage> {
  const { pixels, aspect, lines } = straightenPixels(photo.img, quad, MAX_PAGE)
  const canvas = document.createElement('canvas')
  canvas.width = pixels.width
  canvas.height = pixels.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No canvas to draw the page on')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height), 0, 0)
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY))
  if (!blob) throw new Error('The page could not be saved as a JPEG')
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), aspect, lines }
}
