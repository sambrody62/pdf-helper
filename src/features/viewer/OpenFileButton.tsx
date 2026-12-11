import { useOpenPdf } from './useOpenPdf'
import { useAskFirst, useLeaveGuard } from './useAskFirst'
import { useWindowDrop } from './fileSources'
import { FileInput } from './FileInput'
import './viewer.css'

/**
 * Small "Open" button for the toolbar. While a PDF is open it also takes
 * PDFs dropped on the window, and asks before her changes would be lost.
 */
export function OpenFileButton() {
  const { ask, question } = useAskFirst('open')
  const { inputRef, pick, onInputChange, openFile, error, busy } = useOpenPdf(ask)
  useWindowDrop(file => void openFile(file))
  useLeaveGuard()
  return (
    <span className="open-small">
      <button type="button" onClick={pick} disabled={busy}>Open</button>
      {error && <span role="alert" className="viewer-error">{error}</span>}
      <FileInput inputRef={inputRef} onChange={onInputChange} />
      {question}
    </span>
  )
}
