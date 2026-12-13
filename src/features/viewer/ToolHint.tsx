import { useDoc } from '../../shared/DocContext'
import { Button } from '../../shared/pdf-ui'
import type { Tool } from '../../shared/types'

const WORDS: Record<Exclude<Tool['kind'], 'select'>, string> = {
  text: 'Tap the paper where your words go.',
  check: 'Tap the paper where the checkmark goes.',
  date: 'Tap the paper where the date goes.',
  signature: 'Tap the paper where your signature goes.',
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
          <Button tone="quiet" onClick={() => dispatch({ type: 'setTool', tool: { kind: 'select' } })}>Cancel</Button>
        </>
      )}
    </div>
  )
}
