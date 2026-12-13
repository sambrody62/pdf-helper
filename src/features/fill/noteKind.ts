import { statusLine, type FieldStatus } from '../../shared/fieldStatus'

/** What the tag beside a box says, or null when it has none. */
export type NoteKind = 'review' | 'later' | 'source' | null

export function noteKind(status: FieldStatus | undefined, later: boolean, focused: boolean): NoteKind {
  if (status?.kind === 'review') return 'review'
  if (later) return 'later'
  return focused && statusLine(status) ? 'source' : null
}
