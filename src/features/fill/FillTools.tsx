import type { DragEvent } from 'react'
import { useDoc } from '../../shared/DocContext'
import { DATE_DRAG_TYPE } from '../../shared/dateTool'
import type { Tool } from '../../shared/types'
import './fill.css'

type Kind = 'text' | 'check' | 'date'

const TOOLS: { kind: Kind; label: string; name?: string; icon: string; hint?: string }[] = [
  { kind: 'text', label: 'Type text', icon: 'T' },
  { kind: 'check', label: 'Checkmark', icon: '✓' },
  { kind: 'date', label: 'Date', name: "Today's date", icon: '📅', hint: 'Tap, then tap the page. Or drag it onto the page.' },
]

const startDateDrag = (e: DragEvent<HTMLButtonElement>) => {
  e.dataTransfer.setData(DATE_DRAG_TYPE, 'today')
  e.dataTransfer.effectAllowed = 'copy'
}

/** Toolbar buttons that pick "Type text", "Checkmark" or "Date". Date can also be dragged onto a page. */
export function FillTools() {
  const { state, dispatch } = useDoc()
  const pick = (kind: Kind) => {
    const tool: Tool = state.tool.kind === kind ? { kind: 'select' } : { kind }
    dispatch({ type: 'setTool', tool })
  }
  return (
    <>
      {TOOLS.map(t => (
        <button
          key={t.kind}
          type="button"
          className="fill-tool"
          aria-label={t.name}
          title={t.hint}
          aria-pressed={state.tool.kind === t.kind}
          draggable={t.kind === 'date' ? true : undefined}
          onDragStart={t.kind === 'date' ? startDateDrag : undefined}
          onClick={() => pick(t.kind)}
        >
          <span aria-hidden="true" className="fill-tool-icon">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </>
  )
}
