import type { ChangeEvent } from 'react'
import { Button, Icon } from '../../shared/pdf-ui'
import { saveFile } from '../../shared/saveFile'
import { makeFactBackup, readFactBackup } from '../../shared/factBackup'
import { restore, type Fact, type StoredDocument } from '../../shared/factStore'
import type { Change, OnMessage } from './types'

interface Props { documents: StoredDocument[]; facts: Fact[]; change: Change; onMessage: OnMessage }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Save everything to one file, or load it back (on a new Chromebook, say). */
export function DocBackupButtons({ documents, facts, change, onMessage }: Props) {
  const backUp = async () => {
    const make = async () => new Blob([await makeFactBackup(documents, facts)], { type: 'application/json' })
    if (await saveFile('my-documents.json', make)) {
      onMessage(`Saved a backup of ${plural(documents.length, 'paper')} and ${plural(facts.length, 'fact')}.`, false)
    }
  }

  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const result = readFactBackup(await file.text())
    if (!result.ok) { onMessage(result.message, true); return }
    const done = await change(() => restore(result.documents, result.facts))
    if (done !== null) {
      onMessage(`Loaded ${plural(result.documents.length, 'paper')} and ${plural(result.facts.length, 'fact')}.`, false)
    }
  }

  return (
    <section aria-label="Backup">
      <p className="ph-fine">A backup has your papers in it, so it can be big. Keep it somewhere safe.</p>
      <div className="ph-panel-actions">
        <Button icon="download" onClick={() => void backUp()} disabled={documents.length === 0 && facts.length === 0}>
          Back up my documents
        </Button>
        <label className="ph-button ph-button--default ph-file-button">
          <Icon name="upload" />Load a backup
          <input type="file" accept=".json,application/json" onChange={e => void load(e)} />
        </label>
      </div>
    </section>
  )
}
