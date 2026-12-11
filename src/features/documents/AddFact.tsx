import { useState, type FormEvent } from 'react'

/** Type a fact in by hand. */
export function AddFact({ onAdd }: { onAdd: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean) return
    if (await onAdd(clean)) setText('')
  }

  return (
    <form className="doc-add-fact" onSubmit={submit}>
      <label>
        Add a fact
        <input type="text" value={text} placeholder="Example: My case number is 2025FA001234"
          onChange={e => setText(e.target.value)} />
      </label>
      <button type="submit" disabled={!text.trim()}>Add</button>
    </form>
  )
}
