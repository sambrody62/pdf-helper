import { useRef, useState, type ChangeEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { readPdfFile } from './openFile'
import { useLaunchQueue } from './fileSources'

const goNow = (go: () => void) => go()

/**
 * Pick, drop or launch a file → check it → open it. Shared by both open buttons.
 * `ask` decides whether to open the checked file now (default: always).
 */
export function useOpenPdf(ask: (go: () => void) => void = goNow) {
  const { dispatch } = useDoc()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function openFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    const r = await readPdfFile(file)
    setBusy(false)
    if (!r.ok) { setError(r.message); return }
    ask(() => dispatch({ type: 'open', name: r.name, bytes: r.bytes, pageCount: r.pageCount }))
  }

  useLaunchQueue(file => void openFile(file))

  const pick = () => inputRef.current?.click()

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still works
    void openFile(file)
  }

  return { inputRef, pick, onInputChange, openFile, error, busy }
}
