type Writable = { write: (b: Blob) => Promise<void>; close: () => Promise<void> }
type FileHandle = { createWritable: () => Promise<Writable> }
type SavePicker = (opts: { suggestedName: string }) => Promise<FileHandle>

/** The picked file, 'cancelled', or 'download' when there is no usable "Save as" window. */
type Target = FileHandle | 'cancelled' | 'download'

function pickTarget(suggestedName: string): Promise<Target> {
  const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker
  if (!picker) return Promise.resolve('download')
  return picker({ suggestedName }).catch((e: unknown) =>
    // Any other failure (for example the click no longer counts): fall back to a download.
    (e as DOMException).name === 'AbortError' ? 'cancelled' : 'download',
  )
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Save a file. Opens Chrome's "Save as" window FIRST, straight from her click
 * (Chrome only allows that for a few seconds after a click), then calls `make`
 * and writes the file. Without that window it makes the file and downloads it.
 * Returns false if she cancelled; the file is then never made.
 * Call it from a click handler with no `await` before it.
 */
export async function saveFile(suggestedName: string, make: () => Promise<Blob>): Promise<boolean> {
  const target = await pickTarget(suggestedName)
  if (target === 'cancelled') return false
  const blob = await make()
  if (target === 'download') {
    download(blob, suggestedName)
    return true
  }
  const w = await target.createWritable()
  await w.write(blob)
  await w.close()
  return true
}

/** "lease.pdf" + "-signed", "pdf" → "lease-signed.pdf" */
export function fileName(original: string, suffix: string, ext: string): string {
  const base = original.replace(/\.[^.]+$/, '') || 'document'
  return `${base}${suffix}.${ext}`
}
