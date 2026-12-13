import { useFileActions } from './useFileActions'

/** Stand-ins for the ••• menu's Open and Close PDF, which call the same file actions. */
export function OpenFileButton() {
  const { pick, busy } = useFileActions()
  return <button type="button" onClick={pick} disabled={busy}>Open</button>
}

export function CloseFileButton() {
  const { askClose } = useFileActions()
  return <button type="button" onClick={askClose}>Close PDF</button>
}
