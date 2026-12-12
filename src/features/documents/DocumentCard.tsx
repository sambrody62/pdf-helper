import { useEffect, useRef, useState } from 'react'
import { AccessCodeDialog } from '../../shared/AccessCodeDialog'
import { addFacts, deleteDocument, type Fact, type StoredDocument } from '../../shared/factStore'
import { FactList } from './FactList'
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
    <div className="doc-confirm" role="group" aria-label={`Delete ${title} and its facts?`}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onNo() } }}>
      <p>Delete {title} and its facts? Are you sure?</p>
      <button type="button" className="danger" onClick={onYes}>Yes, delete</button>
      <button type="button" ref={no} onClick={onNo}>No, keep it</button>
    </div>
  )
}

/** One saved paper: its facts, "Read this document" and Delete. */
export function DocumentCard({ doc, facts, change, searchable }: Props) {
  const { state, read, reset } = useReadDocument(doc)
  const [asking, setAsking] = useState(false)
  const busy = state.step === 'reading' || state.step === 'review'
  const readButton = useRef<HTMLButtonElement>(null)
  const wasBusy = useRef(false)
  useEffect(() => {
    if (wasBusy.current && state.step === 'idle') readButton.current?.focus()
    wasBusy.current = busy
  }, [busy, state.step])

  const save = async (list: Reviewed[]) => {
    const have = new Set(facts.map(f => f.text))
    const fresh = list.filter(f => !have.has(f.text)).map(f => ({ ...f, docId: doc.id, source: doc.title }))
    if ((await change(() => addFacts(fresh))) !== null) reset()
  }

  return (
    <section className="doc-card" aria-labelledby={`doc-${doc.id}`}>
      <div className="doc-card-head">
        <h3 id={`doc-${doc.id}`}>{doc.title}</h3>
        <span className="doc-kind">{doc.kind === 'pdf' ? 'PDF' : 'Photo'}</span>
      </div>
      <FactList facts={facts} change={change} />
      {facts.length > 0 && !searchable && <p className="doc-hint">Tap "Read it again" so you can search this paper.</p>}
      {state.step === 'reading' && <p role="status">Reading… This can take a minute.</p>}
      {state.step === 'error' && <p className="dlg-error" role="alert">{state.message}</p>}
      {state.step === 'review' && (
        <FactReview found={state.found} skippedPages={state.skippedPages} onSave={l => void save(l)} onCancel={reset} />
      )}
      {state.step === 'needCode' && <AccessCodeDialog onDone={() => void read()} onCancel={reset} />}
      {asking ? <ConfirmDelete title={doc.title} onNo={() => setAsking(false)}
        onYes={() => void change(() => deleteDocument(doc.id))} /> : (
        <div className="doc-row">
          <button type="button" ref={readButton} className="primary" disabled={busy} onClick={() => void read()}>
            {facts.length ? 'Read it again' : 'Read this document'}
          </button>
          <button type="button" aria-label={`Delete ${doc.title}`} onClick={() => setAsking(true)}>Delete</button>
        </div>
      )}
    </section>
  )
}
