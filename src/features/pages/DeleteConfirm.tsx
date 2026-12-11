import { useEffect, useRef } from 'react'

interface Props {
  number: number
  onYes: () => void
  onNo: () => void
}

/** In-app "Are you sure?" for deleting a page. Focus starts on the safe choice. */
export function DeleteConfirm({ number, onYes, onNo }: Props) {
  const no = useRef<HTMLButtonElement>(null)
  useEffect(() => { no.current?.focus() }, [])
  return (
    <div className="page-confirm" role="group" aria-label={`Delete page ${number}?`}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onNo() } }}>
      <p>Delete page {number}?</p>
      <button type="button" className="danger" onClick={onYes}>Yes, delete</button>
      <button type="button" ref={no} onClick={onNo}>No, keep it</button>
    </div>
  )
}
