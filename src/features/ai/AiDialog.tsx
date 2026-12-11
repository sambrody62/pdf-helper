import { useEffect, useId, useRef, type ReactNode } from 'react'
import './ai.css'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A simple in-app window. Escape or the backdrop closes it. */
export function AiDialog({ title, onClose, children }: Props) {
  const titleId = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = box.current?.querySelector<HTMLElement>('input, textarea, select, button')
    ;(first ?? box.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [onClose])

  return (
    <div className="ai-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} className="ai-dialog" role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  )
}
