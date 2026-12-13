import { useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { Button } from '../../shared/pdf-ui'
import { stillEmpty } from '../../shared/StillEmpty'
import { StillEmptyStep } from '../../shared/StillEmptyStep'
import type { OpenDoc } from '../../shared/types'
import { MoreList } from './MoreList'
import type { SaveFormat } from './outputs'
import { Preview } from './Preview'
import { useBuiltPdf, type Built } from './useBuiltPdf'
import { useSaving, type SaveState } from './useSaving'
import './export.css'

type Way = SaveFormat | 'email'

function saveLabel(built: Built, saving: SaveState): string {
  if (saving.status === 'working') return saving.total > 1 ? `Making page ${saving.done} of ${saving.total}…` : 'Saving…'
  return built.status === 'building' ? 'Getting it ready…' : 'Save PDF'
}

function PreviewStep({ bytes, onBack }: { bytes: Uint8Array; onBack: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <>
      <div className="ph-panel-actions"><Button tone="quiet" icon="left" autoFocus onClick={onBack}>Back</Button></div>
      <div className="send-preview" ref={box}><Preview bytes={bytes} scrollRoot={box} /></div>
    </>
  )
}

function SendOptions({ doc, emailAction }: { doc: OpenDoc; emailAction: () => void }) {
  const built = useBuiltPdf(doc)
  const { state: saving, save } = useSaving(doc.name)
  const [more, setMore] = useState(false)
  const [checking, setChecking] = useState<Way | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const ready = built.status === 'ready' && saving.status !== 'working'

  // No await before `save`: the "Save as" window opens on this same click.
  const go = (way: Way) => {
    setChecking(null)
    if (way === 'email') emailAction()
    else if (built.status === 'ready') void save(way, built.bytes, doc.pages.length)
  }
  const start = (way: Way) => (stillEmpty(doc).length ? setChecking(way) : go(way))

  if (checking) {
    return <StillEmptyStep way={checking === 'email' ? 'send' : 'save'} disabled={checking !== 'email' && !ready}
      onAnyway={() => go(checking)} onBack={() => setChecking(null)} />
  }
  if (previewing && built.status === 'ready') return <PreviewStep bytes={built.bytes} onBack={() => setPreviewing(false)} />
  return (
    <>
      <p>Save a copy of this form as a PDF. It looks just like the paper, filled in.</p>
      <div className="ph-panel-actions">
        <Button icon="download" tone="primary" disabled={!ready} onClick={() => start('pdf')}>{saveLabel(built, saving)}</Button>
        <Button icon="down" tone="quiet" aria-expanded={more} onClick={() => setMore(m => !m)}>More</Button>
      </div>
      {more && <MoreList emailAction={() => start('email')} onSave={start} onPreview={() => setPreviewing(true)} ready={ready} />}
      {built.status === 'error' && <p role="alert" className="export-error">We couldn’t get your file ready. Close this and try again.</p>}
      {saving.status === 'error' && <p role="alert" className="export-error">{saving.message}</p>}
    </>
  )
}

/** The Send panel: Save PDF first, with More for Email, PNG, JPG, Word and See it first. */
export function SendPanel({ emailAction }: { emailAction: () => void }) {
  const { state } = useDoc()
  return state.doc ? <SendOptions doc={state.doc} emailAction={emailAction} /> : null
}
