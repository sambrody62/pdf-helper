// The copy of the page sent to the AI has each line's number written in red over the middle of the line,
// in the clear room the line finder made sure is there, so the AI can tie each number to the right line.
// Pure pixels (no canvas), so the real-AI check (eval/readPage.ts) marks its pages the same way.
import type { ReadPageLine } from '../../../shared/photoRead'

/** Digits 0–9, 5 dots wide and 7 tall, one row a string. */
const DIGITS = [
  '01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111',
  '11110000010000101110000010000111110', '00010001100101010010111110001000010', '11111100001111000001000011000101110',
  '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110',
  '01110100011000101111000010001001100',
]
const W = 5
const H = 7
const RED = [210, 0, 0]

export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

function dot(img: Pixels, x: number, y: number, size: number, channels: number) {
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
    const px = x + dx, py = y + dy
    if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue
    const i = (py * img.width + px) * channels
    img.data[i] = RED[0]; img.data[i + 1] = RED[1]; img.data[i + 2] = RED[2]
  }
}

function digitAt(img: Pixels, digit: number, left: number, top: number, size: number, channels: number) {
  const rows = DIGITS[digit]
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (rows[r * W + c] === '1') dot(img, left + c * size, top + r * size, size, channels)
  }
}

/** Write each line's number over the middle of the line, sized to its room (1–3 px a dot). */
export function markLines(img: Pixels, lines: ReadPageLine[], channels = 4): void {
  for (const l of lines) {
    if (!/^\d+$/.test(l.id)) continue
    const room = l.h * img.height
    const size = Math.max(1, Math.min(3, Math.floor((0.7 * room) / H)))
    const width = l.id.length * (W + 1) * size - size
    const left = Math.round((l.x + l.w / 2) * img.width - width / 2)
    const top = Math.round((l.y + l.h) * img.height - H * size - Math.max(1, size))
    ;[...l.id].forEach((d, i) => digitAt(img, Number(d), left + i * (W + 1) * size, top, size, channels))
  }
}
