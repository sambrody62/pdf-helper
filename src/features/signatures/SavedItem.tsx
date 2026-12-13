import { Button } from '../../shared/pdf-ui'
import { useState, type FormEvent } from 'react'
import type { SavedSignature } from './types'

interface Props {
  sig: SavedSignature
  onUse: () => void
  onRename: (name: string) => void
  onDelete: () => void
}

type Mode = 'show' | 'rename' | 'confirmDelete'

export function SavedItem({ sig, onUse, onRename, onDelete }: Props) {
  const [mode, setMode] = useState<Mode>('show')
  const [name, setName] = useState(sig.name)

  const save = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim()
    if (clean) onRename(clean)
    setMode('show')
  }

  if (mode === 'rename') {
    return (
      <li className="sig-item">
        <form className="sig-row" onSubmit={save}>
          <label className="sig-field">
            New name
            <input className="ph-input" value={name} onChange={e => setName(e.target.value)} autoFocus />
          </label>
          <Button tone="primary" type="submit">Save name</Button>
          <Button onClick={() => { setName(sig.name); setMode('show') }}>Cancel</Button>
        </form>
      </li>
    )
  }

  return (
    <li className="sig-item">
      <button type="button" className="sig-use" onClick={onUse}>
        <span className="sig-checker"><img src={sig.dataUrl} alt="" /></span>
        <span>{sig.name}</span>
      </button>
      {mode === 'confirmDelete' ? (
        <div className="sig-row">
          <span>Delete this signature? It can't come back.</span>
          <Button tone="danger" icon="trash" onClick={onDelete}>Yes, delete</Button>
          <Button onClick={() => setMode('show')} autoFocus>No, keep it</Button>
        </div>
      ) : (
        <div className="sig-row">
          <Button tone="quiet" icon="edit" aria-label={`Rename ${sig.name}`} onClick={() => setMode('rename')}>Rename</Button>
          <Button tone="quiet" icon="trash" aria-label={`Delete ${sig.name}`} onClick={() => setMode('confirmDelete')}>Delete</Button>
        </div>
      )}
    </li>
  )
}
