import { useRef, type ReactNode } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { useOpenPdf } from './useOpenPdf'
import { useAskFirst, useLeaveGuard } from './useAskFirst'
import { useWindowDrop } from './fileSources'
import { FileInput } from './FileInput'
import { FileActionsContext } from './useFileActions'
import './viewer.css'

/**
 * Always mounted while a PDF is open. Owns the hidden file chooser, drops on
 * the window and the tab-close guard. With unsaved changes, opening or closing
 * asks first in the Send panel (`step: 'unsaved'`); `goAnyway` then goes on.
 */
export function FileHost({ children }: { children: ReactNode }) {
  const { dispatch } = useDoc()
  const { show } = usePanels()
  const pending = useRef<(() => void) | null>(null)
  const ask = useAskFirst((kind, go) => {
    pending.current = go
    show({ id: 'send', step: 'unsaved', ask: kind })
  })
  const { inputRef, pick, takePicture, onInputChange, openFile, error, busy } = useOpenPdf((go, kind = 'open') => ask(kind, go))
  useWindowDrop(file => void openFile(file))
  useLeaveGuard()
  const askClose = () => ask('close', () => dispatch({ type: 'close' }))
  const goAnyway = () => {
    const go = pending.current
    pending.current = null
    go?.()
  }

  return (
    <FileActionsContext.Provider value={{ pick, takePicture, askOpen: go => ask('open', go), askClose, goAnyway, busy }}>
      {children}
      {error && <p role="alert" className="viewer-error file-error">{error}</p>}
      <FileInput inputRef={inputRef} onChange={onInputChange} />
    </FileActionsContext.Provider>
  )
}
