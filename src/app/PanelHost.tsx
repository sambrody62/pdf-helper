import type { ReactNode } from 'react'
import { EdgePanel } from '../shared/pdf-ui'
import { usePanels } from '../shared/panels/PanelContext'
import type { PanelId, PanelRequest } from '../shared/panels/types'
import { PagesPanel } from '../features/pages'
import { SignBody } from '../features/signatures'
import { SendPanel } from '../features/export'
import { EmailBody } from '../features/email'
import { HelpPanel } from './HelpPanel'
import { UnsavedStep } from './UnsavedStep'

const TITLES: Record<PanelId, string> = { pages: 'Pages', sign: 'Sign', help: 'Help', send: 'Send' }

/** Send's steps. Export cannot import email, so the email form comes in as `emailAction`. */
function SendBody({ panel }: { panel: Extract<PanelRequest, { id: 'send' }> }) {
  const { show } = usePanels()
  if (panel.step === 'unsaved' && panel.ask) return <UnsavedStep leaving={panel.ask} />
  if (panel.step === 'email') return <EmailBody onBack={() => show({ id: 'send' })} />
  return <SendPanel emailAction={() => show({ id: 'send', step: 'email' })} />
}

function body(panel: PanelRequest): ReactNode {
  switch (panel.id) {
    case 'pages': return <PagesPanel />
    case 'sign': return <SignBody targetBox={panel.targetBox} />
    case 'help': return <HelpPanel />
    case 'send': return <SendBody panel={panel} />
  }
}

/**
 * The one open panel inside the kit's `EdgePanel`. Keyed by the panel id, so
 * switching panels mounts a fresh one and its focus-on-mount runs again.
 */
export function PanelHost() {
  const { panel, close } = usePanels()
  if (!panel) return null
  return <EdgePanel key={panel.id} title={TITLES[panel.id]} onClose={() => close()}>{body(panel)}</EdgePanel>
}
