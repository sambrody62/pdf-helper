import type { DocAction } from '../../shared/docReducer'
import type { AskedBox, PageRef } from '../../shared/types'
import type { AiField } from './describeFields'
import type { BoxMarks } from './drafts'
import type { Question } from './fillClient'

/** Each box named by the question that asked about it; a box's own label can be as little as "20". */
function questionLabels(questions: Question[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const q of questions) {
    q.fields.forEach((name, i) => out.set(name, q.fields.length > 1 ? `${q.text} (box ${i + 1} of ${q.fields.length})` : q.text))
  }
  return out
}

/** Remember the boxes she was asked about (with words and page), so Save and Email can say which are still empty. */
export function rememberBoxes(marks: BoxMarks, questions: Question[], fields: AiField[], pages: PageRef[]): DocAction[] {
  const { asked, later, settled } = marks
  const byName = new Map(fields.map(f => [f.name, f]))
  const labels = questionLabels(questions)
  const boxes = asked.flatMap((name): AskedBox[] => {
    const f = byName.get(name)
    const pageId = f && pages[f.page - 1]?.id
    return f ? [{ name, label: labels.get(name) ?? f.label ?? name, ...(pageId ? { pageId } : {}) }] : []
  })
  return [{ type: 'markAsked', boxes }, { type: 'clearLater', names: settled }, { type: 'markLater', names: later }]
}
