import type { ChangeEvent } from 'react'
import { addDocument } from '../../shared/factStore'
import { fileKind, titleFor } from '../../shared/paperRules'
import type { Change, OnMessage } from './types'

const NOT_A_PAPER = "That file isn't a PDF or a picture. Pick a PDF or a photo."

interface Props { change: Change; onMessage: OnMessage }

/** "Add a PDF or photo" and "Take a picture" (the camera, on a Chromebook or phone). */
export function AddDocument({ change, onMessage }: Props) {
  const add = async (e: ChangeEvent<HTMLInputElement>, fromCamera: boolean) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const kind = fileKind(file)
    if (!kind) { onMessage(NOT_A_PAPER, true); return }
    const title = fromCamera ? `Photo from ${new Date().toLocaleDateString()}` : titleFor(file.name)
    const saved = await change(() => addDocument({ title, kind, blob: file }))
    if (saved) onMessage(`Added "${title}". Now tap "Read this document".`, false)
  }

  return (
    <div className="doc-row">
      <label className="doc-file-button">
        Add a PDF or photo
        <input type="file" accept="application/pdf,.pdf,image/*" className="doc-hidden-input"
          onChange={e => void add(e, false)} />
      </label>
      <label className="doc-file-button">
        Take a picture
        <input type="file" accept="image/*" capture="environment" className="doc-hidden-input"
          onChange={e => void add(e, true)} />
      </label>
    </div>
  )
}
