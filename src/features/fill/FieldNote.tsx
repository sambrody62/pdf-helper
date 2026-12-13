import type { CSSProperties } from 'react'
import { statusLine, type FieldStatus } from '../../shared/fieldStatus'
import type { NoteKind } from './noteKind'
import { Icon } from '../../shared/pdf-ui'
import type { FormField } from '../../shared/types'
import { shortLabel } from '../../shared/tagLabel'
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
  /** The box she is in: its tag stays when a panel covers the margin. */
  active: boolean
  /** A "Check suggestion" or "Later" pill: open the box's question. */
  onAsk: () => void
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

/** A pencil for what she typed, a lock for a private number from You, else a page. */
function iconOf(status: FieldStatus | undefined) {
  const name = status?.kind === 'typed' ? 'edit' : status?.source.kind === 'details' && status.source.private ? 'lock' : 'file'
  return { name, 'data-icon': name } as const
}

/**
 * The tag beside a box: where its answer came from, "Check suggestion", or "Later". The pills open the box's
 * question card (Use this / Change it for a suggestion).
 */
export function FieldNote({ kind, field, size, top, under, status, active, onAsk }: Props) {
  const style = placeTag(field, size, top, under)
  const on = active ? { 'data-active': '' } : {}
  if (kind === 'review') {
    return <button type="button" tabIndex={-1} className="fill-pill fill-margin" style={style} {...on} onClick={onAsk}>Check suggestion</button>
  }
  if (kind === 'later') {
    return <button type="button" tabIndex={-1} className="fill-pill fill-pill-later fill-margin" style={style} {...on} onClick={onAsk}>Later · {shortLabel(field.label)}</button>
  }
  return (
    <p className="fill-note fill-margin" style={style} {...on}>
      <Icon {...iconOf(status)} />{statusLine(status)}
    </p>
  )
}
