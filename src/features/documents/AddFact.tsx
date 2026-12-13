import { useId, useState, type FormEvent } from 'react'
import { Button } from '../../shared/pdf-ui'

/** Type a fact in by hand. */
export function AddFact({ onAdd }: { onAdd: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState('')
  const id = useId()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean) return
    if (await onAdd(clean)) setText('')
  }

  return (
    <form className="you-add-fact" onSubmit={e => void submit(e)}>
      <label htmlFor={id}>Add a fact</label>
      <span>
        <input id={id} className="ph-input" type="text" value={text} placeholder="Like: My case number is 2025FA001234"
          onChange={e => setText(e.target.value)} />
        <Button type="submit" disabled={!text.trim()}>Add</Button>
      </span>
    </form>
  )
}
