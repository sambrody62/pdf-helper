import type { ReactNode } from 'react'
import { EdgePanel } from '../shared/pdf-ui'
import { useDoc } from '../shared/DocContext'
import { NotesPanel } from '../shared/NotesPanel'
import { usePanels } from '../shared/panels/PanelContext'
import type { PanelId, PanelRequest } from '../shared/panels/types'
import { PagesPanel } from '../features/pages'
import { SignBody } from '../features/signatures'
import { SendPanel } from '../features/export'
import { EmailBody } from '../features/email'
import { YouPanel } from '../features/documents'
import { DetailsSection, FillPanel, PrivateNumbers } from '../features/ai'
import { PhotoPanel, ReadPanel } from '../features/photo'
import { useOpenFileActions } from '../features/viewer'
import { HelpPanel } from './HelpPanel'
import { UnsavedStep } from './UnsavedStep'
import { WelcomePanel } from './WelcomePanel'

const TITLES: Record<PanelId, string> = {
  pages: 'Pages', sign: 'Sign', help: 'Help', send: 'Send', you: 'You', notes: 'Instructions and notes', welcome: 'Welcome', fill: 'Fill', photo: 'Picture of a paper', read: 'Read the picture',
}

/** Send's steps. Export cannot import email, so the email form comes in as `emailAction`. */
function SendBody({ panel }: { panel: Extract<PanelRequest, { id: 'send' }> }) {
  const { show } = usePanels()
  if (panel.step === 'unsaved' && panel.ask) return <UnsavedStep leaving={panel.ask} />
  if (panel.step === 'email') return <EmailBody onBack={() => show({ id: 'send' })} />
  return <SendPanel emailAction={() => show({ id: 'send', step: 'email' })} />
}

/** The open form's notes. */
function NotesBody() {
  const { state } = useDoc()
  return state.doc ? <NotesPanel formBytes={state.doc.bytes} /> : null
}

/** The photo steps. With a PDF open, the new one replaces it only after the unsaved-changes question. */
function PhotoBody({ file }: { file?: File }) {
  const actions = useOpenFileActions()
  return <PhotoPanel file={file} askFirst={actions?.askOpen ?? (go => go())} />
}

function body(panel: PanelRequest): ReactNode {
  switch (panel.id) {
    case 'pages': return <PagesPanel />
    case 'sign': return <SignBody targetBox={panel.targetBox} />
    case 'help': return <HelpPanel />
    case 'send': return <SendBody panel={panel} />
    // Documents cannot import ai, so her details come in as slots.
    case 'you': return <YouPanel step={panel.step} details={<DetailsSection />} privateNumbers={<PrivateNumbers />} />
    case 'notes': return <NotesBody />
    case 'welcome': return <WelcomePanel />
    case 'fill': return <FillPanel />
    case 'photo': return <PhotoBody file={panel.file} />
    case 'read': return <ReadPanel />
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
