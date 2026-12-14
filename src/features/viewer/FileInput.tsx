import type { ChangeEvent, RefObject } from 'react'

/** Files the chooser offers: PDFs, and pictures of a paper (HEIC opens only where the browser can read it). */
const ACCEPT = 'application/pdf,.pdf,image/jpeg,image/png,image/webp,image/heic,.jpg,.jpeg,.png,.webp,.heic'

/** The hidden file chooser both open buttons click. */
export function FileInput({ inputRef, onChange }: {
  inputRef: RefObject<HTMLInputElement | null>
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPT}
      aria-label="Choose a PDF or a picture"
      hidden
      onChange={onChange}
    />
  )
}
