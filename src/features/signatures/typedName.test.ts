import { describe, expect, it, vi } from 'vitest'
import { drawTypedName, type TypedDeps } from './typedName'
import type { InkImage } from './ink'

/** A fake canvas that "draws" text as a solid block 10 px per letter wide, and records what it was told. */
function fakeDeps(faces: unknown[] = [{}]) {
  const calls: string[] = []
  const fonts: string[] = []
  const deps: TypedDeps = {
    loadFont: vi.fn(async (font: string) => { calls.push(`load ${font}`); return faces }),
    makeCanvas: (width, height) => {
      const pixels = new Uint8ClampedArray(width * height * 4)
      const ctx = {
        font: '', fillStyle: '', textBaseline: 'top' as CanvasTextBaseline,
        measureText: (t: string) => ({ width: t.length * 10 }),
        fillText: (t: string, x: number, y: number) => {
          calls.push(`draw ${t}`)
          fonts.push(ctx.font)
          for (let yy = y - 20; yy < y; yy++) {
            for (let xx = x; xx < x + t.length * 10; xx++) pixels[(yy * width + xx) * 4 + 3] = 255
          }
        },
        getImageData: (): InkImage => ({ data: pixels, width, height }),
      }
      return ctx
    },
    encode: (img: InkImage) => `data:image/png;base64,${img.width}x${img.height}`,
  }
  return { deps, calls, fonts }
}

describe('drawTypedName', () => {
  it('waits for the font before drawing, then draws the name in it', async () => {
    const { deps, calls, fonts } = fakeDeps()
    await drawTypedName('Ana Ruiz', 'Great Vibes', deps)
    expect(calls[0]).toMatch(/^load .*"Great Vibes"/)
    expect(calls).toContain('draw Ana Ruiz')
    expect(calls.indexOf('draw Ana Ruiz')).toBeGreaterThan(0)
    expect(fonts.every(f => f.includes('"Great Vibes"'))).toBe(true)
  })

  it('never draws in a stand-in font: no picture when the font did not load', async () => {
    const { deps, calls } = fakeDeps([])
    expect(await drawTypedName('Ana Ruiz', 'Great Vibes', deps)).toBeNull()
    expect(calls.some(c => c.startsWith('draw'))).toBe(false)
  })

  it('no picture when loading the font fails outright', async () => {
    const { deps } = fakeDeps()
    deps.loadFont = vi.fn(async () => { throw new Error('offline') })
    expect(await drawTypedName('Ana Ruiz', 'Caveat', deps)).toBeNull()
  })

  it('crops to the writing, gives a signature picture and its shape', async () => {
    const { deps } = fakeDeps()
    const img = await drawTypedName('Ana Ruiz', 'Caveat', deps)
    // 8 letters × 10 px + 8 px either side; 20 px tall + 8 px either side.
    expect(img).toEqual({ dataUrl: 'data:image/png;base64,96x36', aspect: 96 / 36 })
  })

  it('trims the spaces around the name and gives nothing for an empty name', async () => {
    const { deps, calls } = fakeDeps()
    await drawTypedName('  Ana  ', 'Caveat', deps)
    expect(calls).toContain('draw Ana')
    expect(await drawTypedName('   ', 'Caveat', deps)).toBeNull()
  })

  it('draws big enough to print sharply', async () => {
    const { deps, calls } = fakeDeps()
    await drawTypedName('Ana', 'Caveat', deps)
    const size = Number(/load (\d+)px/.exec(calls[0])![1])
    expect(size).toBeGreaterThanOrEqual(120)
  })
})
