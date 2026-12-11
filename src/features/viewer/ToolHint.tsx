import { useDoc } from '../../shared/DocContext'
import type { Tool } from '../../shared/types'

const WORDS: Record<Exclude<Tool['kind'], 'select'>, string> = {
  text: 'Now click the page where you want your words.',
  check: 'Now click the page where the checkmark goes.',
  date: 'Now click the page where the date goes.',
  signature: 'Now click the page where your signature goes.',
}

/** The one "what to do next" line for a picked tool, with a way out. */
export function ToolHint() {
  const { state, dispatch } = useDoc()
  const kind = state.tool.kind
  return (
    <div role="status" aria-label="What to do next" className="tool-hint">
      {kind !== 'select' && (
        <>
          <span>{WORDS[kind]}</span>
          <button type="button" onClick={() => dispatch({ type: 'setTool', tool: { kind: 'select' } })}>Cancel</button>
        </>
      )}
    </div>
  )
}
