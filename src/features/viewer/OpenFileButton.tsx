import { useFileActions } from './useFileActions'

/** Small "Open" button. The work happens in `FileHost`. */
export function OpenFileButton() {
  const { pick, busy } = useFileActions()
  return <button type="button" onClick={pick} disabled={busy}>Open</button>
}
