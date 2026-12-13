import type { ChangeEvent } from 'react'
import { Icon } from '../../shared/pdf-ui'
import { addDocument } from '../../shared/factStore'
import { fileKind, titleFor } from '../../shared/paperRules'
import type { Change, OnMessage } from './types'

const NOT_A_PAPER = "That file isn't a PDF or a picture. Pick a PDF or a photo."

interface Props { change: Change; onMessage: OnMessage; onAdded: () => void }

/** "Add a PDF or photo" and "Take a picture" (the camera, on a Chromebook or phone). */
export function AddDocument({ change, onMessage, onAdded }: Props) {
  const add = async (e: ChangeEvent<HTMLInputElement>, fromCamera: boolean) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const kind = fileKind(file)
    if (!kind) { onMessage(NOT_A_PAPER, true); return }
    const title = fromCamera ? `Photo from ${new Date().toLocaleDateString()}` : titleFor(file.name)
    const saved = await change(() => addDocument({ title, kind, blob: file }))
    if (!saved) return
    onMessage(`Added "${title}". Now tap "Read this document".`, false)
    onAdded()
  }

  return (
    <div className="ph-panel-actions ph-panel-actions--stack">
      <label className="ph-button ph-button--primary ph-file-button">
        <Icon name="upload" />Add a PDF or photo
        <input type="file" accept="application/pdf,.pdf,image/*" autoFocus onChange={e => void add(e, false)} />
      </label>
      <label className="ph-button ph-button--default ph-file-button">
        <Icon name="upload" />Take a picture
        <input type="file" accept="image/*" capture="environment" onChange={e => void add(e, true)} />
      </label>
    </div>
  )
}
