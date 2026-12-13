import { useEffect, useRef, useState, type RefObject } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { Button } from '../../shared/pdf-ui'
import { useStillEmpty } from '../../shared/StillEmpty'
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

const panelOf = (b: HTMLElement) => b.closest<HTMLElement>('.ph-edge-panel')

/**
 * Each time the choices show (a new Send request, or Back from a step), focus
 * goes to Save PDF, or to the panel while Save PDF waits. Once the file is
 * ready, focus resting on the panel itself moves on to Save PDF.
 */
function useChoicesFocus(save: RefObject<HTMLButtonElement | null>, showing: boolean, ready: boolean) {
  const { panel } = usePanels()
  useEffect(() => {
    const b = save.current
    if (!showing || !b) return
    if (b.disabled) panelOf(b)?.focus()
    else b.focus()
  }, [save, showing, panel])
  useEffect(() => {
    const b = save.current
    if (showing && ready && b && document.activeElement === panelOf(b)) b.focus()
  }, [save, showing, ready])
}

function SendOptions({ doc, emailAction }: { doc: OpenDoc; emailAction: () => void }) {
  const built = useBuiltPdf(doc)
  const { state: saving, save } = useSaving(doc.name)
  const [more, setMore] = useState(false)
  const [checking, setChecking] = useState<Way | null>(null)
  const empty = useStillEmpty()
  const [previewing, setPreviewing] = useState(false)
  const ready = built.status === 'ready' && saving.status !== 'working'
  const saveButton = useRef<HTMLButtonElement>(null)
  useChoicesFocus(saveButton, !checking && !previewing, ready)

  // No await before `save`: the "Save as" window opens on this same click.
  const go = (way: Way) => {
    setChecking(null)
    if (way === 'email') emailAction()
    else if (built.status === 'ready') void save(way, built.bytes, built.doc)
  }
  const start = (way: Way) => (empty.length ? setChecking(way) : go(way))

  if (checking) {
    return <StillEmptyStep way={checking === 'email' ? 'send' : 'save'} disabled={checking !== 'email' && !ready}
      onAnyway={() => go(checking)} onBack={() => setChecking(null)} />
  }
  if (previewing && built.status === 'ready') return <PreviewStep bytes={built.bytes} onBack={() => setPreviewing(false)} />
  return (
    <>
      <p>Save a copy of this form as a PDF. It looks just like the paper, filled in.</p>
      <div className="ph-panel-actions">
        <Button ref={saveButton} icon="download" tone="primary" disabled={!ready} onClick={() => start('pdf')}>{saveLabel(built, saving)}</Button>
        <Button icon="down" tone="quiet" aria-expanded={more} onClick={() => setMore(m => !m)}>More</Button>
      </div>
      {more && <MoreList emailAction={() => start('email')} onSave={start} onPreview={() => setPreviewing(true)} ready={ready} />}
      {built.status === 'error' && <p role="alert" className="export-error">We couldn’t get your file ready. Close this and try again.</p>}
      {/* The live message reads the failure out; this copy stays quiet. */}
      {saving.status === 'error' && <p className="export-error">{saving.message}</p>}
    </>
  )
}

/** The Send panel: Save PDF first, with More for Email, PNG, JPG, Word and See it first. */
export function SendPanel({ emailAction }: { emailAction: () => void }) {
  const { state } = useDoc()
  return state.doc ? <SendOptions doc={state.doc} emailAction={emailAction} /> : null
}
