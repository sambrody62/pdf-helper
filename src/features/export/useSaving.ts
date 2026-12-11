import { useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { saveFile } from '../../shared/saveFile'
import { makeOutput, outputName, type SaveFormat } from './outputs'
import { openPageImages } from './pageImages'

export type SaveState =
  | { status: 'idle' }
  | { status: 'working'; done: number; total: number }
  | { status: 'error' }

/** Open the "Save as" window, then make the chosen file and write it there. */
export function useSaving(docName: string, onSaved: () => void) {
  const [state, setState] = useState<SaveState>({ status: 'idle' })
  const { dispatch } = useDoc()

  /** Call straight from the Save click: the "Save as" window must open before any waiting. */
  async function save(format: SaveFormat, pdfBytes: Uint8Array, pageCount: number) {
    setState({ status: 'working', done: 0, total: 0 })
    try {
      const make = async () => {
        const out = await makeOutput(format, pdfBytes, docName, openPageImages, (done, total) =>
          setState({ status: 'working', done, total }),
        )
        return out.blob
      }
      const ok = await saveFile(outputName(format, docName, pageCount), make)
      setState({ status: 'idle' })
      if (ok) { dispatch({ type: 'markSaved' }); onSaved() }
    } catch {
      setState({ status: 'error' })
    }
  }

  return { state, save }
}
