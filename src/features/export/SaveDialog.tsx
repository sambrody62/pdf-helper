import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { OpenDoc } from '../../shared/types'
import { FormatChoice } from './FormatChoice'
import { Preview } from './Preview'
import type { SaveFormat } from './outputs'
import { useBuiltPdf } from './useBuiltPdf'
import { useSaving, type SaveState } from './useSaving'
import { useEscapeLayer } from '../../shared/escape/EscapeContext'
import './export.css'

function StatusLine({ building, saving }: { building: boolean; saving: SaveState }) {
  if (saving.status === 'error') {
    return <p role="alert" className="export-error">Saving didn’t work. Please try again.</p>
  }
  let text = ''
  if (building) text = 'Getting your file ready…'
  else if (saving.status === 'working') {
    text = saving.total > 1 ? `Making page ${saving.done} of ${saving.total}…` : 'Saving…'
  }
  return <p role="status" className="export-status">{text}</p>
}

const TABBABLE = 'button:not(:disabled), input:not(:disabled)'

/** Tab from the last control goes to the first, Shift+Tab from the first (or the title) to the last. */
function keepFocusInside(e: KeyboardEvent<HTMLDivElement>) {
  const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(TABBABLE))
    .filter(el => !(el instanceof HTMLInputElement && el.type === 'radio' && !el.checked))
  if (all.length === 0) return
  const first = all[0]
  const last = all[all.length - 1]
  const at = document.activeElement
  const outsideList = !all.includes(at as HTMLElement)
  if (e.shiftKey && (at === first || outsideList)) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
}

interface Props {
  doc: OpenDoc
  onClose: () => void
}

export function SaveDialog({ doc, onClose }: Props) {
  const built = useBuiltPdf(doc)
  const [format, setFormat] = useState<SaveFormat>('pdf')
  const { state: saving, save } = useSaving(doc.name, onClose)
  const heading = useRef<HTMLHeadingElement>(null)
  const pagesBox = useRef<HTMLDivElement>(null)
  const busy = built.status !== 'ready' || saving.status === 'working'

  useEffect(() => heading.current?.focus(), [])
  useEscapeLayer('dialog', true, onClose)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Tab') keepFocusInside(e)
  }

  return (
    <div className="export-backdrop">
      <div className="export-dialog" role="dialog" aria-modal="true" aria-labelledby="export-title" onKeyDown={onKeyDown}>
        <header className="export-header">
          <h2 id="export-title" ref={heading} tabIndex={-1}>Check before saving</h2>
          <button type="button" onClick={onClose}>Close</button>
        </header>
        <div className="export-body">
          <div className="export-pages" ref={pagesBox}>
            {built.status === 'ready' && <Preview bytes={built.bytes} scrollRoot={pagesBox} />}
            {built.status === 'error' && (
              <p role="alert" className="export-error">
                We couldn’t get your file ready. Close this and try again.
              </p>
            )}
          </div>
          <div className="export-side">
            <FormatChoice value={format} onChange={setFormat} disabled={saving.status === 'working'} />
            <button
              type="button"
              className="primary export-save"
              disabled={busy}
              onClick={() => { if (built.status === 'ready') void save(format, built.bytes, doc.pages.length) }}
            >
              Save
            </button>
            <StatusLine building={built.status === 'building'} saving={saving} />
          </div>
        </div>
      </div>
    </div>
  )
}
