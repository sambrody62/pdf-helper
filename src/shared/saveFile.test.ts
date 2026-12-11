import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveFile } from './saveFile'

type Win = { showSaveFilePicker?: unknown }

function fakePicker(fail?: string) {
  const write = vi.fn(async () => {})
  const close = vi.fn(async () => {})
  const picker = vi.fn(async () => {
    if (fail) throw new DOMException('no', fail)
    return { createWritable: async () => ({ write, close }) }
  })
  ;(window as unknown as Win).showSaveFilePicker = picker
  return { picker, write, close }
}

function watchDownloads() {
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  return vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
}

afterEach(() => {
  delete (window as unknown as Win).showSaveFilePicker
  vi.restoreAllMocks()
})

describe('saveFile', () => {
  it('opens the "Save as" window right away, before making the file', async () => {
    const { picker, write } = fakePicker()
    const blob = new Blob(['hi'])
    const make = vi.fn(async () => blob)
    const done = saveFile('a.pdf', make)
    expect(picker).toHaveBeenCalledWith({ suggestedName: 'a.pdf' })
    expect(make).not.toHaveBeenCalled()
    expect(await done).toBe(true)
    expect(write).toHaveBeenCalledWith(blob)
  })

  it('does not make the file if she cancels the "Save as" window', async () => {
    fakePicker('AbortError')
    const click = watchDownloads()
    const make = vi.fn(async () => new Blob(['hi']))
    expect(await saveFile('a.pdf', make)).toBe(false)
    expect(make).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })

  it('downloads the file when there is no "Save as" window', async () => {
    const click = watchDownloads()
    const blob = new Blob(['hi'])
    expect(await saveFile('a.pdf', async () => blob)).toBe(true)
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(click).toHaveBeenCalled()
  })

  it('downloads the file when the "Save as" window cannot open', async () => {
    fakePicker('SecurityError')
    const click = watchDownloads()
    expect(await saveFile('a.pdf', async () => new Blob(['hi']))).toBe(true)
    expect(click).toHaveBeenCalled()
  })

  it('passes on a failure to make the file', async () => {
    fakePicker()
    await expect(saveFile('a.pdf', async () => { throw new Error('x') })).rejects.toThrow('x')
  })
})
