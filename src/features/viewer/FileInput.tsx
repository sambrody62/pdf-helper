import type { ChangeEvent, RefObject } from 'react'

/** The hidden file chooser both open buttons click. */
export function FileInput({ inputRef, onChange }: {
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="application/pdf,.pdf"
      aria-label="Choose a PDF"
      hidden
      onChange={onChange}
    />
  )
}
