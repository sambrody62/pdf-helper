import { Button } from '../../shared/pdf-ui'
import type { ChangeEvent } from 'react'
import { saveFile } from '../../shared/saveFile'
import { makeBackup, readBackup } from './backup'
import type { SavedSignatures } from './useSavedSignatures'

interface Props {
  saved: SavedSignatures
  onMessage: (text: string, isError: boolean) => void
}

const plural = (n: number) => `${n} signature${n === 1 ? '' : 's'}`

export function BackupButtons({ saved, onMessage }: Props) {
  const list = saved.list ?? []

  const backUp = async () => {
    const make = async () => new Blob([makeBackup(list)], { type: 'application/json' })
    if (await saveFile('my-signatures.json', make)) onMessage(`Saved a backup of ${plural(list.length)}.`, false)
  }

  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const result = readBackup(await file.text())
    if (!result.ok) { onMessage(result.message, true); return }
    const have = new Set(list.map(s => s.dataUrl))
    const fresh = result.signatures.filter(s => !have.has(s.dataUrl))
    const added = await saved.addMany(fresh)
    if (added !== null) onMessage(fresh.length ? `Loaded ${plural(fresh.length)}.` : 'You already have every signature in that backup.', false)
  }

  return (
    <div className="sig-options">
      <Button onClick={backUp} disabled={list.length === 0}>Back up my signatures</Button>
      <label className="ph-button ph-button--default ph-file-button">
        Load a backup
        <input type="file" accept=".json,application/json" onChange={load} />
      </label>
    </div>
  )
}
