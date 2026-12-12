import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { AccessCodeDialog } from './AccessCodeDialog'
import type { FormNote } from './formNotes'
import { useFormNotes } from './useFormNotes'
import './formInstructions.css'

/** What she sees for one saved item: a note's own words, or a file's name and page count. */
function labelOf(n: FormNote): string {
  if (n.kind === 'file') return n.title
  const text = n.pages[0]?.text ?? ''
  return text.length > 80 ? `${text.slice(0, 79)}…` : text
}

function NoteForm({ onSave, onCancel }: { onSave: (text: string) => Promise<boolean>; onCancel: () => void }) {
  const [text, setText] = useState('')
  const id = useId()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (text.trim() && await onSave(text)) onCancel()
  }
  return (
    <form className="fi-note" onSubmit={e => void submit(e)}>
      <label htmlFor={id}>Your note</label>
      <textarea id={id} rows={3} autoFocus value={text} onChange={e => setText(e.target.value)}
        placeholder='Like: "Use my maiden name" or "Leave section 4 blank"' />
      <div className="fi-row">
        <button type="submit" className="primary" disabled={!text.trim()}>Save note</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function NoteList({ notes, onRemove }: { notes: FormNote[]; onRemove: (id: string) => void }) {
  if (!notes.length) return <p className="fi-empty">Nothing added yet.</p>
  return (
    <ul className="fi-list" aria-label="Added for this form">
      {notes.map(n => (
        <li key={n.id} className="fi-item">
          <span className="fi-text">
            {labelOf(n)}
            {n.kind === 'file' && <small> · {n.pages.length === 1 ? '1 page' : `${n.pages.length} pages`}</small>}
          </span>
          <button type="button" aria-label={`Remove ${labelOf(n)}`} onClick={() => onRemove(n.id)}>Remove</button>
        </li>
      ))}
    </ul>
  )
}

/** "Add instructions" for one form: its official instructions, a letter about it, or typed notes. */
export function FormInstructions({ formBytes }: { formBytes: Uint8Array }) {
  const { notes, state, error, addFile, addNote, remove, reset } = useFormNotes(formBytes)
  const [writing, setWriting] = useState(false)
  const headingId = useId()

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void addFile(file)
  }

  return (
    <section className="fi-box" aria-labelledby={headingId}>
      <h3 id={headingId}>Instructions for this form</h3>
      <p className="fi-note-text">
        Add the form's instructions, a letter about it, or a note. The AI reads them before it fills this form.
      </p>
      <p className="fi-note-text">They are kept on this computer. Photos and scans are sent to the AI once to read the words.</p>
      {notes === null ? <p>Loading…</p> : <NoteList notes={notes} onRemove={id => void remove(id)} />}
      {state.step === 'reading' && <p role="status">Reading… This can take a minute.</p>}
      {(error || state.step === 'error') && (
        <p className="dlg-error" role="alert">{error ?? (state.step === 'error' ? state.message : '')}</p>
      )}
      {state.step === 'needCode' && (
        <AccessCodeDialog onDone={() => void addFile(state.file)} onCancel={reset} />
      )}
      {writing ? <NoteForm onSave={addNote} onCancel={() => setWriting(false)} /> : (
        <div className="fi-row">
          <label className="fi-file-button">
            Add a PDF or photo
            <input type="file" accept="application/pdf,.pdf,image/*" className="fi-hidden-input"
              disabled={state.step === 'reading'} onChange={pick} />
          </label>
          <button type="button" onClick={() => { reset(); setWriting(true) }}>Write a note</button>
        </div>
      )}
    </section>
  )
}
