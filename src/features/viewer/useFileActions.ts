import { createContext, useContext } from 'react'

export interface FileActions {
  /** Opens the file chooser. */
  pick: () => void
  /** Opens the camera to take a picture of a paper form, asking first if she has unsaved changes. */
  takePicture: () => void
  /** Runs `go` (which opens a new PDF), asking first if she has unsaved changes. */
  askOpen: (go: () => void) => void
  /** Closes the PDF, asking first if she has unsaved changes. */
  askClose: () => void
  /** After the unsaved-changes question: open or close as she asked, losing the changes. */
  goAnyway: () => void
  /** True while a picked file is being checked. */
  busy: boolean
}

export const FileActionsContext = createContext<FileActions | null>(null)

/** The file actions while a PDF is open; null on the Open screen, where there is nothing to lose. */
export const useOpenFileActions = (): FileActions | null => useContext(FileActionsContext)

/** Open and Close for any button or menu item, served by the always-mounted `FileHost`. */
export function useFileActions(): FileActions {
  const actions = useContext(FileActionsContext)
  if (!actions) throw new Error('useFileActions must be used inside <FileHost>')
  return actions
}
