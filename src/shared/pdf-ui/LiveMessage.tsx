import { Button, IconButton } from './components'
import './message.css'

export interface LiveMessageNotice {
  text: string
  tone: 'info' | 'success' | 'warning' | 'error'
  action?: { label: string; run: () => void }
}

/**
 * The pill above the dock, from the mockup's `.demo-message`. Errors are read
 * out as alerts. Warnings and errors get an X, and an action button when given.
 */
export function LiveMessage({ notice, onDismiss }: { notice: LiveMessageNotice | null; onDismiss: () => void }) {
  if (!notice) return null
  const { text, tone, action } = notice
  const stays = tone === 'warning' || tone === 'error'
  return (
    <div className="ph-message" data-tone={tone} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="ph-message__text">{text}</span>
      {action && <Button tone="quiet" className="ph-message__action" onClick={() => { onDismiss(); action.run() }}>{action.label}</Button>}
      {stays && <IconButton label="Close message" icon="close" tone="quiet" onClick={onDismiss} />}
    </div>
  )
}
