import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'

type ButtonProps = ComponentProps<'button'> & {
  icon?: IconName
  tone?: 'default' | 'primary' | 'accent' | 'quiet' | 'danger'
}

export function Button({icon, tone = 'default', type = 'button', className = '', children, ...props}: ButtonProps) {
  return <button {...props} type={type} className={`ph-button ph-button--${tone} ${className}`}>
    {icon && <Icon name={icon} />}{children}
  </button>
}

export function IconButton({label, icon, className = '', ...props}: Omit<ButtonProps, 'children' | 'icon'> & {label: string; icon: IconName}) {
  return <Button {...props} icon={icon} className={`ph-icon-button ${className}`} aria-label={label} title={label} />
}

export function PageTile({number, selected, children, onClick}: {number: number; selected: boolean; children: ReactNode; onClick: () => void}) {
  return <button type="button" className="ph-page-tile" aria-label={`Page ${number}`} aria-current={selected ? 'page' : undefined} onClick={onClick}>
    <span className="ph-page-art" aria-hidden="true">{children}</span>
    <span className="ph-page-caption">Page {number}</span>
  </button>
}

export function ActionDock({onFill, onSign, onSend, busy = false}: {
  onFill: () => void; onSign: () => void; onSend: () => void; busy?: boolean
}) {
  return <div className="ph-dock" role="group" aria-label="Document actions">
    <Button icon="spark" tone="primary" onClick={onFill} disabled={busy} data-dock="fill">{busy ? 'Filling…' : 'Fill'}</Button>
    <Button icon="pen" tone="quiet" onClick={onSign}>Sign</Button>
    <Button icon="download" tone="quiet" onClick={onSend}>Send</Button>
  </div>
}

export function PaperQuestion({title, children, actions, onClose}: {
  title: string; children: ReactNode; actions: ReactNode; onClose: () => void
}) {
  return <section className="ph-question" aria-label={title}>
    <div className="ph-question__head">
      <span className="ph-question__mark"><Icon name="edit" /></span>
      <IconButton label="Close question" icon="close" tone="quiet" onClick={onClose} />
    </div>
    <h2>{title}</h2><div className="ph-question__body">{children}</div>
    <div className="ph-question__actions">{actions}</div>
  </section>
}

export function EdgePanel({title, children, onClose}: {title: string; children: ReactNode; onClose: () => void}) {
  const panel = useRef<HTMLElement>(null)
  // A step inside that already took focus (autoFocus runs first) keeps it.
  useEffect(() => { if (!panel.current?.contains(document.activeElement)) panel.current?.focus() }, [])
  return <aside ref={panel} tabIndex={-1} className="ph-edge-panel" aria-label={title}>
    <div className="ph-edge-panel__head"><h2>{title}</h2><IconButton label="Close panel" icon="close" tone="quiet" onClick={onClose} /></div>
    {children}
  </aside>
}
