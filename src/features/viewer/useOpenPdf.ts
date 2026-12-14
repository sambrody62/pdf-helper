import { useRef, useState, type ChangeEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { isPictureFile, readPdfFile } from './openFile'
import { useLaunchQueue } from './fileSources'

const goNow = (go: () => void) => go()

/**
 * Pick, drop or launch a file → check it → open it. Shared by both open buttons.
 * A picture goes to the photo steps instead, which turn it into the PDF.
 * `ask` decides whether to go on now (default: always).
 */
export function useOpenPdf(ask: (go: () => void, kind?: 'open' | 'photo') => void = goNow) {
  const { dispatch } = useDoc()
  const { show } = usePanels()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    // A file that can't be read at all is no picture; readPdfFile then says it is broken.
    if (await isPictureFile(file).catch(() => false)) {
      setBusy(false)
      ask(() => show({ id: 'photo', file }), 'photo')
      return
    }
    const r = await readPdfFile(file)
    setBusy(false)
    if (!r.ok) { setError(r.message); return }
    ask(() => dispatch({ type: 'open', name: r.name, bytes: r.bytes, pageCount: r.pageCount }))
  }

  useLaunchQueue(file => void openFile(file))

  const pick = () => inputRef.current?.click()
  const takePicture = () => ask(() => show({ id: 'photo' }), 'photo')

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still works
    void openFile(file)
  }

  return { inputRef, pick, takePicture, onInputChange, openFile, error, busy }
}
