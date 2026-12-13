import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useEscapeLayer } from './escape/EscapeContext'
import './dialog.css'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}

/**
 * A simple in-app window. Escape or the backdrop closes it. It is a `dialog`
 * Escape layer, so a window opened on top of another closes alone.
 */
export function Dialog({ title, onClose, children, wide = false }: Props) {
  const titleId = useId()
  const box = useRef<HTMLDivElement>(null)
  useEscapeLayer('dialog', true, onClose)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = box.current?.querySelector<HTMLElement>('input:not([type=file]), textarea, select, button')
    ;(first ?? box.current)?.focus()
    return () => { opener?.focus?.() }
  }, [])

  return (
    <div className="dlg-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} className={wide ? 'dlg dlg-wide' : 'dlg'} role="dialog" tabIndex={-1} aria-modal="true"
        aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  )
}
