import { useEffect, useId, useRef, type KeyboardEvent } from 'react'

export type Leaving = 'open' | 'close'

const WORDS: Record<Leaving, { title: string; go: string }> = {
  open: { title: 'Open a new PDF?', go: 'Open anyway' },
  close: { title: 'Close this PDF?', go: 'Close anyway' },
}

interface Props {
  leaving: Leaving
  name: string
  onSave: () => void
  onGo: () => void
  onKeep: () => void
}

/** In-app "your changes will be lost" question. Focus starts on the safe choice. */
export function UnsavedQuestion({ leaving, name, onSave, onGo, onKeep }: Props) {
  const id = useId()
  const keep = useRef<HTMLButtonElement>(null)
  const words = WORDS[leaving]

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    keep.current?.focus()
    return () => opener?.focus?.()
  }, [])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.stopPropagation(); onKeep() }
  }

  return (
    <div className="unsaved-backdrop">
      <div className="unsaved-dialog" role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={onKeyDown}>
        <h2 id={id}>{words.title}</h2>
        <p>Your changes to {name} will be lost unless you save first.</p>
        <div className="unsaved-actions">
          <button type="button" className="primary" onClick={onSave}>Save first</button>
          <button type="button" onClick={onGo}>{words.go}</button>
          <button type="button" ref={keep} onClick={onKeep}>Keep working</button>
        </div>
      </div>
    </div>
  )
}
