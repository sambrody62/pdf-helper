import type { CSSProperties, KeyboardEvent } from 'react'
import { sourceLine, statusLine, type FieldStatus } from '../../shared/fieldStatus'
import type { NoteKind } from './noteKind'
import { Button, Icon } from '../../shared/pdf-ui'
import type { FormField } from '../../shared/types'
import { laterText } from './tagLabel'
import './status.css'

interface Props {
  kind: Exclude<NoteKind, null>
  field: FormField
  size: { width: number; height: number }
  /** Where the tag sits in the margin on wide screens, in px from the top of the page. */
  top: number
  /** Where the tag sits under its box on narrow screens, in px from the top of the page. */
  under: number
  status: FieldStatus | undefined
  focused: boolean
  onAccept: () => void
  onChangeIt: () => void
  onShowBox: () => void
  /** Escape on the card: close it, back to the box. */
  onClose: () => void
}

/** Under its box on narrow screens (right-aligned for boxes on the right half), beside its row in the margin on wide ones. */
function placeTag(field: FormField, size: Props['size'], top: number, under: number): CSSProperties {
  const { x, w } = field.box
  const end = x > 0.5
  return {
    left: `${(end ? x + w : x) * size.width}px`, top: `${under}px`,
    ...(end ? { translate: '-100% 0' } : {}), ['--top' as string]: `${top}px`,
  }
}

// Clicks on a tag keep focus in the box, so the box stays picked.
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

/** The tag beside a box: where its answer came from, "Check suggestion" with Use this / Change it, or "Later". */
export function FieldNote({ kind, field, size, top, under, status, focused, onAccept, onChangeIt, onShowBox, onClose }: Props) {
  const style = placeTag(field, size, top, under)
  if (kind === 'review' && status?.kind === 'review' && focused) {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    return (
      <div className="fill-note fill-margin fill-review-card" style={style} data-for={field.name} role="group" aria-label="Check suggestion" onKeyDown={escape}>
        <span><Icon name="file" />{sourceLine(status.source)}</span>
        <Button tone="primary" icon="check" data-for={field.name} onMouseDown={keepFocus} onClick={onAccept}>Use this</Button>
        <Button tone="quiet" data-for={field.name} onMouseDown={keepFocus} onClick={onChangeIt}>Change it</Button>
      </div>
    )
  }
  if (kind === 'review') {
    return <button type="button" tabIndex={-1} className="fill-pill fill-margin" style={style} onClick={onShowBox}>Check suggestion</button>
  }
  if (kind === 'later') {
    return <button type="button" tabIndex={-1} className="fill-pill fill-pill-later fill-margin" style={style} onClick={onShowBox}>Later · {laterText(field.label)}</button>
  }
  return (
    <p className="fill-note fill-margin" style={style}>
      <Icon name={status?.kind === 'typed' ? 'edit' : 'file'} />{statusLine(status)}
    </p>
  )
}
