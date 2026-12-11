import { useDoc } from '../../shared/DocContext'
import { useAskFirst } from './useAskFirst'
import './viewer.css'

/** Toolbar "Close PDF": back to the start screen, asking first if she has unsaved changes. */
export function CloseFileButton() {
  const { dispatch } = useDoc()
  const { ask, question } = useAskFirst('close')
  return (
    <>
      <button type="button" onClick={() => ask(() => dispatch({ type: 'close' }))}>Close PDF</button>
      {question}
    </>
  )
}
