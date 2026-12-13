import { useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useNotice } from '../../shared/notice/NoticeContext'
import { saveFile } from '../../shared/saveFile'
import { requestSave } from '../../shared/saveRequest'
import type { OpenDoc } from '../../shared/types'
import { makeOutput, outputName, type SaveFormat } from './outputs'
import { openPageImages } from './pageImages'

export type SaveState =
  | { status: 'idle' }
  | { status: 'working'; done: number; total: number }
  | { status: 'error'; message: string }

const WORDS: Record<SaveFormat, { saved: string; failed: string }> = {
  pdf: { saved: 'PDF saved.', failed: 'Couldn’t save the PDF. Try again.' },
  png: { saved: 'Pictures saved.', failed: 'Couldn’t save the pictures. Try again.' },
  jpg: { saved: 'Pictures saved.', failed: 'Couldn’t save the pictures. Try again.' },
  docx: { saved: 'Word file saved.', failed: 'Couldn’t save the Word file. Try again.' },
}

/**
 * Open the "Save as" window, then make the chosen file and write it there.
 * Success and failure show in the live message. A failure's Try again opens
 * the Send panel, so the next save is made from her latest changes.
 */
export function useSaving(docName: string) {
  const [state, setState] = useState<SaveState>({ status: 'idle' })
  const { dispatch } = useDoc()
  const { say } = useNotice()

  /**
   * Call straight from the click: the "Save as" window must open before any waiting.
   * `pdfBytes` is `doc` made into a file; only `doc` counts as saved.
   */
  async function save(format: SaveFormat, pdfBytes: Uint8Array, doc: OpenDoc): Promise<void> {
    setState({ status: 'working', done: 0, total: 0 })
    try {
      const make = async () => {
        const out = await makeOutput(format, pdfBytes, docName, openPageImages, (done, total) =>
          setState({ status: 'working', done, total }),
        )
        return out.blob
      }
      const ok = await saveFile(outputName(format, docName, doc.pages.length), make)
      setState({ status: 'idle' })
      if (!ok) return
      dispatch({ type: 'markSaved', doc })
      say({ text: WORDS[format].saved, tone: 'success' })
    } catch {
      // saveFile or makeOutput failed (disk, permission, a page that would not draw).
      const message = WORDS[format].failed
      setState({ status: 'error', message })
      say({ text: message, tone: 'error', action: { label: 'Try again', run: requestSave } })
    }
  }

  return { state, save }
}
