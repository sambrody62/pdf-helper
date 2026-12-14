import { Button, IconButton } from './components'
import './message.css'

export interface LiveMessageNotice {
  text: string
  tone: 'info' | 'success' | 'warning' | 'error'
  action?: { label: string; run: () => void }
}

type Props = { notice: LiveMessageNotice | null; onDismiss: () => void }

/** The pill itself, with its action button when given. Every message that stays on screen gets an X. */
function Pill({ notice: { text, tone, action }, onDismiss }: Props & { notice: LiveMessageNotice }) {
  const stays = tone !== 'success' || !!action
  return (
    <div className="ph-message" data-tone={tone}>
      <span className="ph-message__text">{text}</span>
      {action && <Button tone="quiet" className="ph-message__action" onClick={() => { onDismiss(); action.run() }}>{action.label}</Button>}
      {stays && <IconButton label="Close message" icon="close" tone="quiet" onClick={onDismiss} />}
    </div>
  )
}

/**
 * The pill above the dock, from the mockup's `.demo-message`. One status and one
 * alert region stay on the page even when empty, so screen readers announce
 * what goes in: errors in the alert, everything else in the status.
 */
export function LiveMessage({ notice, onDismiss }: Props) {
  const isError = notice?.tone === 'error'
  return (
    <>
      <div className="ph-message-region" role="status">{notice && !isError && <Pill notice={notice} onDismiss={onDismiss} />}</div>
      <div className="ph-message-region" role="alert">{notice && isError && <Pill notice={notice} onDismiss={onDismiss} />}</div>
    </>
  )
}
