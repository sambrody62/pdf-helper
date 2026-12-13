import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'

interface Props {
  /** The suggested words, shown in blue until she decides. */
  suggestion: string
  multiline?: boolean
  className: string
  style: CSSProperties
  label: string
  name: string
  maxLength?: number
  /** The open question's card, when it is about this box. */
  describedBy?: string
  /** Her own words: saved as typed. */
  onChange: (value: string) => void
  /** She kept the suggestion as it was: saved with its source. */
  onAccept: () => void
}

/**
 * A text box holding a suggestion. Her typing stays a draft until Enter or leaving the box;
 * then it is saved as hers, or with the suggestion's source when it still matches. Leaving without
 * a change keeps the suggestion waiting; Escape puts the suggestion back.
 */
export function ReviewText({ suggestion, multiline, className, style, label, name, maxLength, describedBy, onChange, onAccept }: Props) {
  const [draft, setDraft] = useState(suggestion)
  const touched = useRef(false)
  const commit = () => {
    if (!touched.current) return
    touched.current = false
    if (draft === suggestion) onAccept()
    else onChange(draft)
  }
  const edit = (value: string) => { touched.current = true; setDraft(value) }
  const undo = (e: KeyboardEvent) => { if (e.key === 'Escape') { touched.current = false; setDraft(suggestion) } }
  const common = {
    className, style, 'aria-label': label, 'aria-describedby': describedBy, 'data-field': name, 'data-state': 'review', value: draft, onBlur: commit,
  }
  if (multiline) return <textarea {...common} onKeyDown={undo} onChange={e => edit(e.target.value)} />
  const keys = (e: KeyboardEvent) => { undo(e); if (e.key === 'Enter') { e.preventDefault(); commit() } }
  return <input type="text" {...common} maxLength={maxLength} onKeyDown={keys} onChange={e => edit(e.target.value)} />
}
