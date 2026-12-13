import { useEffect, useRef, useState } from 'react'
import { AccessCodeStep } from '../../shared/AccessCodeStep'
import { Button, IconButton } from '../../shared/pdf-ui'
import { addFacts, deleteDocument, type Fact, type StoredDocument } from '../../shared/factStore'
import { FactReview, type Reviewed } from './FactReview'
import { useReadDocument } from './useReadDocument'
import type { Change } from './types'

interface Props {
  doc: StoredDocument
  facts: Fact[]
  change: Change
  /** False for a paper read before its words were kept: reading it again makes it searchable. */
  searchable: boolean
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
function useReadFocus(busy: boolean, idle: boolean) {
  const readButton = useRef<HTMLButtonElement>(null)
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && idle) readButton.current?.focus()
    wasBusy.current = busy
  }, [busy, idle])
  return readButton
}

/** One saved paper in You → Your papers: read it (or read it again), check what was found, or delete it. */
export function DocumentCard({ doc, facts, change, searchable }: Props) {
  const { state, read, reset } = useReadDocument(doc)
  const [asking, setAsking] = useState(false)
  const busy = state.step === 'reading' || state.step === 'review'
  const readButton = useReadFocus(busy, state.step === 'idle')
  const id = `doc-${doc.id}`

  const save = async (list: Reviewed[]) => {
    const have = new Set(facts.map(f => f.text))
    const fresh = list.filter(f => !have.has(f.text)).map(f => ({ ...f, docId: doc.id, source: doc.title }))
    if ((await change(() => addFacts(fresh))) !== null) reset()
  }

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
        {state.step === 'review' && (
          <FactReview title={doc.title} found={state.found} skippedPages={state.skippedPages} onSave={l => void save(l)} />
        )}
        {state.step === 'needCode' && <AccessCodeStep onDone={() => void read()} onCancel={reset} />}
        {asking && <ConfirmDelete title={doc.title} onNo={() => setAsking(false)}
          onYes={() => void change(() => deleteDocument(doc.id))} />}
      </section>
    </li>
  )
}
