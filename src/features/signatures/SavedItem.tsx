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
            <input value={name} onChange={e => setName(e.target.value)} autoFocus />
          </label>
          <button type="submit" className="primary">Save name</button>
          <button type="button" onClick={() => { setName(sig.name); setMode('show') }}>Cancel</button>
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
          <button type="button" className="sig-danger" onClick={onDelete}>Yes, delete</button>
          <button type="button" onClick={() => setMode('show')} autoFocus>No, keep it</button>
        </div>
      ) : (
        <div className="sig-row">
          <button type="button" aria-label={`Rename ${sig.name}`} onClick={() => setMode('rename')}>Rename</button>
          <button type="button" aria-label={`Delete ${sig.name}`} onClick={() => setMode('confirmDelete')}>Delete</button>
        </div>
      )}
    </li>
  )
}
