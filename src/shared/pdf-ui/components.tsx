import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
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

export function Surface({className = '', ...props}: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`ph-surface ${className}`} />
}

export function Status({children, tone = 'neutral'}: {children: ReactNode; tone?: 'neutral' | 'success' | 'warning'}) {
  return <span className={`ph-status ph-status--${tone}`}><span aria-hidden="true" />{children}</span>
}

export function Progress({value, total, label}: {value: number; total: number; label: string}) {
  const ratio = total > 0 ? Math.min(Math.max(value / total, 0), 1) : 0
  return <div className="ph-progress" role="progressbar" aria-label={label} aria-valuetext={`${value} of ${total}`}
    aria-valuenow={Math.round(ratio * 100)}><span style={{width: `${ratio * 100}%`}} /></div>
}

export function PageTile({number, selected, children, onClick}: {number: number; selected: boolean; children: ReactNode; onClick: () => void}) {
  return <button type="button" className="ph-page-tile" aria-label={`Page ${number}`} aria-current={selected ? 'page' : undefined} onClick={onClick}>
    <span className="ph-page-art" aria-hidden="true">{children}</span>
    <span className="ph-page-caption">Page {number}</span>
  </button>
}

export function FieldRow({label, value, current, onClick}: {label: string; value: string; current?: boolean; onClick: () => void}) {
  return <button type="button" className="ph-field-row" data-current={current || undefined} onClick={onClick}>
    <span className="ph-field-row__state" data-filled={Boolean(value) || undefined}>
      {value ? <Icon name="check" /> : <span />}
    </span>
    <span className="ph-field-row__content"><strong>{label}</strong><span>{value || 'Empty'}</span></span>
    <Icon name="right" className="ph-field-row__arrow" />
  </button>
}

export function Dialog({title, children, actions, onClose}: {title: string; children: ReactNode; actions?: ReactNode; onClose: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog className="ph-dialog" ref={dialog} aria-label={title} onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="ph-dialog__top"><h2>{title}</h2><IconButton label="Close dialog" icon="close" tone="quiet" onClick={onClose} /></div>
    <div className="ph-dialog__body">{children}</div>
    {actions && <div className="ph-dialog__actions">{actions}</div>}
  </dialog>
}

export function ActionDock({onFill, onSign, onSend, busy = false}: {
  onFill: () => void; onSign: () => void; onSend: () => void; busy?: boolean
}) {
  return <div className="ph-dock" role="group" aria-label="Document actions">
    <Button icon="spark" tone="primary" onClick={onFill} disabled={busy}>{busy ? 'Filling…' : 'Fill'}</Button>
    <Button icon="pen" tone="quiet" onClick={onSign}>Sign</Button>
    <Button icon="download" tone="quiet" onClick={onSend}>Send</Button>
  </div>
}

export function PaperField({label, state = 'empty', children, ...props}: HTMLAttributes<HTMLDivElement> & {
  label: string; state?: 'empty' | 'filled' | 'review'; children: ReactNode
}) {
  return <div {...props} className={`ph-paper-field ${props.className || ''}`} data-state={state}>
    <span className="ph-paper-field__label">{label}</span>{children}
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
