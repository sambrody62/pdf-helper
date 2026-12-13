import { useFileActions } from './useFileActions'

/** "Close PDF": back to the start screen. `FileHost` asks first if she has unsaved changes. */
export function CloseFileButton() {
  const { askClose } = useFileActions()
  return <button type="button" onClick={askClose}>Close PDF</button>
}
