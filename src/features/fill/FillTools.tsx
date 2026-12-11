import { useDoc } from '../../shared/DocContext'
import type { Tool } from '../../shared/types'
import './fill.css'

const TOOLS: { kind: 'text' | 'check'; label: string; icon: string }[] = [
  { kind: 'text', label: 'Type text', icon: 'T' },
  { kind: 'check', label: 'Checkmark', icon: '✓' },
]

/** Toolbar buttons that pick "Type text" or "Checkmark". */
export function FillTools() {
  const { state, dispatch } = useDoc()
  const pick = (kind: 'text' | 'check') => {
    const tool: Tool = state.tool.kind === kind ? { kind: 'select' } : { kind }
    dispatch({ type: 'setTool', tool })
  }
  return (
    <>
      {TOOLS.map(t => (
        <button key={t.kind} type="button" className="fill-tool" aria-pressed={state.tool.kind === t.kind} onClick={() => pick(t.kind)}>
          <span aria-hidden="true" className="fill-tool-icon">{t.icon}</span>
          {t.label}
        </button>
      ))}
    </>
  )
}
