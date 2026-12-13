import { useDoc } from '../../shared/DocContext'
import { sourceLine, type FieldStatus } from '../../shared/fieldStatus'
import { usePanels } from '../../shared/panels/PanelContext'
import { Button } from '../../shared/pdf-ui'
import type { AiField } from './describeFields'

type Review = Extract<FieldStatus, { kind: 'review' }>

/** The words she sees for a suggestion: "Checked" for a tick box, a choice's words for a dropdown. */
function shown(value: string | boolean, field: AiField | undefined): string {
  if (typeof value === 'boolean') return value ? 'Checked' : 'Not checked'
  return field?.options?.find(o => o.value === value)?.label ?? value
}

/** The box on the paper takes the cursor, its words picked so typing replaces them; else its page scrolls into view. */
function goToBox(name: string, pageId: string | undefined) {
  const box = document.querySelector<HTMLElement>(`[data-field="${name.replace(/["\\]/g, '\\$&')}"]`)
  if (!box) {
    if (pageId) document.getElementById(`page-${pageId}`)?.scrollIntoView?.({ block: 'start' })
    return
  }
  box.scrollIntoView?.({ block: 'center' })
  box.focus()
  if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) box.select()
}

/**
 * "Check these": answers Fill wasn't sure of, waiting on the paper. Use this keeps one;
 * Change it closes the panel and puts the cursor in its box.
 */
export function SuggestionList({ fields }: { fields: AiField[] }) {
  const { state, dispatch } = useDoc()
  const { close } = usePanels()
  const doc = state.doc
  if (!doc) return null
  const byName = new Map(fields.map(f => [f.name, f]))
  const at = (name: string) => { const i = fields.findIndex(f => f.name === name); return i < 0 ? fields.length : i }
  const waiting = Object.entries(doc.status)
    .filter((e): e is [string, Review] => e[1].kind === 'review')
    .sort(([a], [b]) => at(a) - at(b))
  if (!waiting.length) return null
  const changeIt = (name: string, field: AiField | undefined) => {
    close(false)
    setTimeout(() => goToBox(name, field && doc.pages[field.page - 1]?.id))
  }
  return (
    <section className="ai-checks" aria-label="Check these">
      <h3>Check these</h3>
      <ul className="ai-list">
        {waiting.map(([name, s]) => {
          const field = byName.get(name)
          const label = field?.label || name
          return (
            <li key={name} className="ai-check-row">
              <p>{label}{field && <small> · page {field.page}</small>}</p>
              <p className="ai-check-value">{shown(s.value, field)}</p>
              <small>{sourceLine(s.source)}</small>
              <div className="ai-actions">
                <Button tone="primary" aria-label={`Use this: ${label}`} onClick={() => dispatch({ type: 'accept', name })}>Use this</Button>
                <Button tone="quiet" aria-label={`Change it: ${label}`} onClick={() => changeIt(name, field)}>Change it</Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
