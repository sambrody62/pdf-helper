import { useState } from 'react'
import { useFactStore } from '../../shared/useFactStore'
import { usePaperPages } from '../../shared/usePaperPages'
import { YOU_TOLD_US, addFacts } from '../../shared/factStore'
import { AddDocument } from './AddDocument'
import { AddFact } from './AddFact'
import { DocBackupButtons } from './DocBackupButtons'
import { DocumentCard } from './DocumentCard'
import { FactList } from './FactList'
import { PaperSearch } from './PaperSearch'

interface Message { text: string; isError: boolean }

export function DocumentsPanel({ onClose }: { onClose: () => void }) {
  const store = useFactStore()
  const pages = usePaperPages() ?? []
  const searchable = new Set(pages.map(p => p.docId))
  const [message, setMessage] = useState<Message | null>(null)
  const say = (text: string, isError: boolean) => setMessage({ text, isError })
  const facts = store.facts ?? []
  const yours = facts.filter(f => f.docId === null)

  const addMine = (text: string) =>
    store.change(() => addFacts([{ docId: null, text, source: YOU_TOLD_US, edited: false }]))

  return (
    <div className="doc-panel">
      <p className="dlg-note">
        The AI reads your papers once and makes a list of facts. Check the list. When you fill a form, the AI gets
        the list and a few short parts of your papers that fit the form.
      </p>
      <p className="dlg-note">
        Your papers stay on this computer. Reading a paper sends its words or pictures to the AI one time.
        Social Security numbers typed in a paper are hidden first. Photos are sent just as they look, so cover any
        private numbers before you take a picture.
      </p>
      <AddDocument change={store.change} onMessage={say} />
      <PaperSearch pages={pages} />
      {(store.error || message) && (
        <p className={store.error || message?.isError ? 'dlg-error' : 'doc-ok'} role={store.error || message?.isError ? 'alert' : 'status'}>
          {store.error ?? message?.text}
        </p>
      )}
      {store.documents === null ? <p>Loading…</p>
        : store.documents.length === 0 ? <p className="doc-empty">No papers yet. Add one to get started.</p>
        : store.documents.map(d => (
          <DocumentCard key={d.id} doc={d} facts={facts.filter(f => f.docId === d.id)} change={store.change}
            searchable={searchable.has(d.id)} />
        ))}
      <section className="doc-card" aria-labelledby="doc-yours">
        <h3 id="doc-yours">Facts you told us</h3>
        <FactList facts={yours} change={store.change} />
        <AddFact onAdd={addMine} />
      </section>
      <DocBackupButtons documents={store.documents ?? []} facts={facts} change={store.change} onMessage={say} />
      <div className="dlg-actions">
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
