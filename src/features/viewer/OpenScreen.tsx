import { Button } from '../../shared/pdf-ui'
import { useState, type DragEvent } from 'react'
import { useOpenPdf } from './useOpenPdf'
import { FileInput } from './FileInput'
import './viewer.css'

/** Shown when no file is open: open a PDF, take a picture of a paper, or drop a file anywhere here. */
export function OpenScreen() {
  const { inputRef, pick, takePicture, onInputChange, openFile, error, busy } = useOpenPdf()
  const [over, setOver] = useState(false)

  const onDragOver = (e: DragEvent) => { e.preventDefault(); setOver(true) }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    void openFile(e.dataTransfer.files?.[0])
  }

  return (
    <section
      className={`open-screen${over ? ' is-over' : ''}`}
      aria-label="Open a PDF"
      onDragOver={onDragOver}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <h1 className="open-title">PDF Helper</h1>
      <Button tone="primary" icon="folder" className="open-big" onClick={pick} disabled={busy}>
        {busy ? 'Opening…' : 'Open a PDF'}
      </Button>
      <Button icon="camera" className="open-photo" onClick={takePicture} disabled={busy}>Take a picture of a paper form</Button>
      <p className="open-hint">Or drag a PDF or a picture here.</p>
      {error && <p role="alert" className="viewer-error">{error}</p>}
      <FileInput inputRef={inputRef} onChange={onInputChange} />
    </section>
  )
}
