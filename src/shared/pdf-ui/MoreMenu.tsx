import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { useEscapeLayer } from '../escape/EscapeContext'
import { Button, IconButton } from './components'
import type { IconName } from './icons'
import './menu.css'

export interface MenuItem {
  id: string
  label: string
  icon: IconName
  /** Runs after the menu has closed. `opener` is the "More" button, for focus to go back to. */
  onPick: (opener: HTMLElement | null) => void
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void
}

/** Up and down arrows move between the items, like a real menu. */
function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'))
  const at = items.indexOf(document.activeElement as HTMLElement)
  const next = e.key === 'ArrowDown' ? at + 1 : at - 1
  items[(next + items.length) % items.length]?.focus()
  e.preventDefault()
}

/** The ••• menu, from the mockup. Escape (the `menu` layer) or a tap outside closes it. */
export function MoreMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = () => root.current?.querySelector<HTMLElement>('.ph-menu-trigger') ?? null
  useEscapeLayer('menu', open, () => { setOpen(false); trigger()?.focus() })

  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <div className="ph-menu" ref={root}>
      <IconButton className="ph-menu-trigger" icon="more" tone="quiet" label="More" aria-haspopup="menu"
        aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="ph-menu-list" role="menu" aria-label="More" onKeyDown={moveFocus}>
          {items.map(item => (
            <Button key={item.id} role="menuitem" icon={item.icon} tone="quiet"
              draggable={item.onDragStart ? true : undefined} onDragStart={item.onDragStart}
              onClick={() => { setOpen(false); item.onPick(trigger()) }}>{item.label}</Button>
          ))}
        </div>
      )}
    </div>
  )
}
