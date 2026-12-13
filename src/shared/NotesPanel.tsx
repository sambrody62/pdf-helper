import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { AccessCodeStep } from './AccessCodeStep'
import type { FormNote } from './formNotes'
import { useNotice } from './notice/NoticeContext'
import { Button, Icon, IconButton } from './pdf-ui'
import { useFormNotes } from './useFormNotes'
import './notesPanel.css'

const pagesOf = (n: FormNote) => (n.pages.length === 1 ? '1 page' : `${n.pages.length} pages`)

/** One saved item: a typed note's words, or a file's name that opens to show its pages. */
function NoteRow({ note, onRemove }: { note: FormNote; onRemove: () => void }) {
  const name = note.kind === 'note' ? note.pages[0]?.text ?? '' : note.title
  return (
    <li>
      {note.kind === 'note' ? <span><small>Your note</small>{name}</span> : (
        <details>
          <summary><small>Instructions · {pagesOf(note)}</small>{name}</summary>
          {note.pages.map(p => <p key={p.page}><small>Page {p.page}</small>{p.text}</p>)}
        </details>
      )}
      <IconButton icon="close" tone="quiet" label={`Remove ${name}`} onClick={onRemove} />
    </li>
  )
}

function TypeNote({ onAdd }: { onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('')
  const id = useId()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (text.trim() && await onAdd(text)) setText('')
  }
  return (
    <form className="notes-form" onSubmit={e => void submit(e)}>
      <label htmlFor={id}>Type a note</label>
      <textarea id={id} className="ph-input" rows={2} value={text} placeholder="Use my maiden name"
        onChange={e => setText(e.target.value)} />
      <Button type="submit" disabled={!text.trim()}>Add note</Button>
    </form>
  )
}

/**
 * ••• → Instructions and notes: the open form's instructions, a letter about it, or
 * notes she types. Fill reads them before it fills this form.
 */
export function NotesPanel({ formBytes }: { formBytes: Uint8Array }) {
  const { notes, state, error, addFile, addNote, remove, reset } = useFormNotes(formBytes)
  const { say } = useNotice()
  const added = (ok: boolean) => { if (ok) say({ text: 'Added. It will be read before this form is filled.', tone: 'success' }) }
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void addFile(file).then(added)
  }
  const typed = async (text: string) => {
    const ok = await addNote(text)
    if (ok) say({ text: 'Your note is added.', tone: 'success' })
    return ok
  }
  const problem = error ?? (state.step === 'error' ? state.message : null)

  return (
    <div className="notes-panel">
      <p>Add the form’s instructions, a letter about it, or a note. It’s read before this form is filled.</p>
      {!!notes?.length && (
        <ul className="ph-rows notes-list" aria-label="Added for this form">
          {notes.map(n => <NoteRow key={n.id} note={n} onRemove={() => void remove(n.id)} />)}
        </ul>
      )}
      {state.step === 'needCode' ? <AccessCodeStep onDone={() => void addFile(state.file).then(added)} onCancel={reset} /> : (
        <div className="ph-panel-actions">
          <label className="ph-button ph-button--default ph-file-button">
            <Icon name="upload" />Add a PDF or photo
            <input type="file" accept="application/pdf,.pdf,image/*" disabled={state.step === 'reading'} onChange={pick} />
          </label>
        </div>
      )}
      {state.step === 'reading' && <p role="status">Reading… This can take a minute.</p>}
      {problem && <p className="ph-field-error" role="alert">{problem}</p>}
      <TypeNote onAdd={typed} />
      <p className="ph-fine"><Icon name="lock" /> They are kept on this computer. Photos and scans are sent to the AI once to read the words.</p>
    </div>
  )
}
