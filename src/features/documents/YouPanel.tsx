import { useEffect, useRef, type ReactNode } from 'react'
import { useNotice } from '../../shared/notice/NoticeContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { Button } from '../../shared/pdf-ui'
import { useFactStore } from '../../shared/useFactStore'
import { usePaperPages } from '../../shared/usePaperPages'
import { YOU_TOLD_US, addFacts } from '../../shared/factStore'
import { AddFact } from './AddFact'
import { AddPaperStep } from './AddPaperStep'
import { DocBackupButtons } from './DocBackupButtons'
import { DocumentCard } from './DocumentCard'
import { FactRows } from './FactRows'
import { PaperSearch } from './PaperSearch'
import type { OnMessage } from './types'
import './documents.css'

interface Props {
  step?: 'addPaper'
  /** The details she typed. They live in the ai feature, so PanelHost passes them in. */
  details: ReactNode
  privateNumbers: ReactNode
}

/** "Add a paper" gets the keyboard back when she comes back from the add-paper step. */
function useBackFocus(step: Props['step']) {
  const addButton = useRef<HTMLButtonElement>(null)
  const was = useRef(step)
  useEffect(() => {
    if (was.current === 'addPaper' && !step) addButton.current?.focus()
    was.current = step
  }, [step])
  return addButton
}

/**
 * The You panel: search her papers, her details and facts (each row says where it
 * came from), private numbers, her papers, Add a paper, and backups.
 */
export function YouPanel({ step, details, privateNumbers }: Props) {
  const store = useFactStore()
  const pages = usePaperPages() ?? []
  const { show } = usePanels()
  const { say } = useNotice()
  const addButton = useBackFocus(step)
  const onMessage: OnMessage = (text, isError) => say({ text, tone: isError ? 'error' : 'success' })
  useEffect(() => { if (store.error) say({ text: store.error, tone: 'error' }) }, [store.error, say])

  if (step === 'addPaper') {
    return <AddPaperStep change={store.change} onMessage={onMessage} onBack={() => show({ id: 'you' })} />
  }
  const facts = store.facts ?? []
  const searchable = new Set(pages.map(p => p.docId))
  const documents = store.documents
  const addMine = (text: string) => store.change(() => addFacts([{ docId: null, text, source: YOU_TOLD_US, edited: false }]))
  return (
    <div className="you-panel">
      {!!documents?.length && <PaperSearch pages={pages} />}
      <h3 className="ph-panel-heading">Your details</h3>
      {details}
      <FactRows facts={facts} change={store.change} />
      <AddFact onAdd={addMine} />
      {privateNumbers}
      <h3 className="ph-panel-heading">Your papers</h3>
      {documents === null ? <p className="ph-quiet-line">Loading…</p>
        : documents.length === 0 ? <p className="ph-quiet-line">No papers yet. Add one, like a bill or a letter from the court.</p>
        : (
          <ul className="ph-rows you-papers">
            {documents.map(d => (
              <DocumentCard key={d.id} doc={d} facts={facts.filter(f => f.docId === d.id)} change={store.change}
                searchable={searchable.has(d.id)} />
            ))}
          </ul>
        )}
      <Button ref={addButton} icon="upload" onClick={() => show({ id: 'you', step: 'addPaper' })}>Add a paper</Button>
      <h3 className="ph-panel-heading">Backups</h3>
      <DocBackupButtons documents={documents ?? []} facts={facts} change={store.change} onMessage={onMessage} />
    </div>
  )
}
