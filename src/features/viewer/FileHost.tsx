import type { ReactNode } from 'react'
import { useDoc } from '../../shared/DocContext'
import { useOpenPdf } from './useOpenPdf'
import { useAskFirst, useLeaveGuard } from './useAskFirst'
import { useWindowDrop } from './fileSources'
import { FileInput } from './FileInput'
import { FileActionsContext } from './useFileActions'
import './viewer.css'

/**
 * Always mounted while a PDF is open. Owns the hidden file chooser, drops on
 * the window, the tab-close guard and both "your changes will be lost"
 * questions, so they outlive whatever button or menu item asked for them.
 */
export function FileHost({ children }: { children: ReactNode }) {
  const { dispatch } = useDoc()
  const opening = useAskFirst('open')
  const closing = useAskFirst('close')
  const { inputRef, pick, onInputChange, openFile, error, busy } = useOpenPdf(opening.ask)
  useWindowDrop(file => void openFile(file))
  useLeaveGuard()
  const askClose = () => closing.ask(() => dispatch({ type: 'close' }))

  return (
    <FileActionsContext.Provider value={{ pick, askClose, busy }}>
      {children}
      {error && <p role="alert" className="viewer-error file-error">{error}</p>}
      <FileInput inputRef={inputRef} onChange={onInputChange} />
      {opening.question}
      {closing.question}
    </FileActionsContext.Provider>
  )
}
