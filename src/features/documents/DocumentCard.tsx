import { useEffect, useRef, useState } from 'react'
import { AccessCodeStep } from '../../shared/AccessCodeStep'
import { Button, IconButton } from '../../shared/pdf-ui'
import { deleteDocument, type Fact, type StoredDocument } from '../../shared/factStore'
import { useReadDocument, type Found } from './useReadDocument'
import type { Change } from './types'

interface Props {
  doc: StoredDocument
  facts: Fact[]
  change: Change
  /** False for a paper read before its words were kept: reading it again makes it searchable. */
  searchable: boolean
  /** The AI read the paper: You shows what it found across the whole panel. */
  onFound: (found: Found[], skippedPages: number) => void
  /** She just finished checking this paper, so its read button takes the keyboard back. */
  focusRead: boolean
}

function ConfirmDelete({ title, onYes, onNo }: { title: string; onYes: () => void; onNo: () => void }) {
  const no = useRef<HTMLButtonElement>(null)
  useEffect(() => { no.current?.focus() }, [])
  return (
    <div className="you-confirm" role="group" aria-label={`Delete ${title} and its facts?`}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onNo() } }}>
      <p>Delete {title} and its facts? Are you sure?</p>
      <div className="ph-panel-actions">
        <Button tone="danger" icon="trash" onClick={onYes}>Yes, delete</Button>
        <Button ref={no} tone="quiet" onClick={onNo}>No, keep it</Button>
      </div>
    </div>
  )
}

/** The read button gets the keyboard back when reading or checking ends. */
function useReadFocus(busy: boolean, idle: boolean, focusNow: boolean) {
  const readButton = useRef<HTMLButtonElement>(null)
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && idle) readButton.current?.focus()
    wasBusy.current = busy
  }, [busy, idle])
  useEffect(() => { if (focusNow) readButton.current?.focus() }, [focusNow])
  return readButton
}

/** One saved paper in You → Your papers: read it (or read it again), check what was found, or delete it. */
export function DocumentCard({ doc, facts, change, searchable, onFound, focusRead }: Props) {
  const { state, read, reset } = useReadDocument(doc)
  const [asking, setAsking] = useState(false)
  const busy = state.step === 'reading'
  const readButton = useReadFocus(busy, state.step === 'idle', focusRead)
  const id = `doc-${doc.id}`
  useEffect(() => {
    if (state.step !== 'review') return
    onFound(state.found, state.skippedPages)
    reset()
  }, [state, onFound, reset])

  return (
    <li>
      <section className="ph-row-body you-paper" aria-labelledby={id}>
        <div className="you-paper-head">
          <span><small>{doc.kind === 'pdf' ? 'PDF' : 'Photo'}</small><h4 id={id}>{doc.title}</h4></span>
          <Button ref={readButton} tone={facts.length ? 'quiet' : 'accent'} disabled={busy} onClick={() => void read()}>
            {facts.length ? 'Read it again' : 'Read this document'}
          </Button>
          <IconButton icon="trash" tone="quiet" label={`Delete ${doc.title}`} onClick={() => setAsking(true)} />
        </div>
        {facts.length > 0 && !searchable && <p className="ph-fine">Tap "Read it again" so you can search this paper.</p>}
        {state.step === 'reading' && <p role="status">Reading… This can take a minute.</p>}
        {state.step === 'error' && <p className="ph-field-error" role="alert">{state.message}</p>}
        {state.step === 'needCode' && <AccessCodeStep onDone={() => void read()} onCancel={reset} />}
        {asking && <ConfirmDelete title={doc.title} onNo={() => setAsking(false)}
          onYes={() => void change(() => deleteDocument(doc.id))} />}
      </section>
    </li>
  )
}
