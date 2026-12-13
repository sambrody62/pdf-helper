import { Button } from '../../shared/pdf-ui'
import type { SaveFormat } from './outputs'

const PICTURES: { format: SaveFormat; label: string }[] = [
  { format: 'png', label: 'Save as PNG' },
  { format: 'jpg', label: 'Save as JPG' },
  { format: 'docx', label: 'Save as Word' },
]

interface Props {
  /** Email lives in its own feature, so it comes in as a slot. */
  emailAction: () => void
  onSave: (format: SaveFormat) => void
  onPreview: () => void
  /** The finished file is made; until then the save buttons wait. */
  ready: boolean
}

/** Send → More: Email PDF, the other kinds of file, and See it first. */
export function MoreList({ emailAction, onSave, onPreview, ready }: Props) {
  return (
    <>
      <ul className="ph-option-list" aria-label="More ways to send">
        <li><Button tone="quiet" icon="mail" onClick={emailAction}>Email PDF</Button></li>
        {PICTURES.map(p => (
          <li key={p.format}><Button tone="quiet" icon="file" disabled={!ready} onClick={() => onSave(p.format)}>{p.label}</Button></li>
        ))}
        <li><Button tone="quiet" icon="pages" disabled={!ready} onClick={onPreview}>See it first</Button></li>
      </ul>
      <p className="ph-option-note">PNG, JPG and Word keep each page as a picture. More than one page of pictures comes in a zip folder.</p>
    </>
  )
}
