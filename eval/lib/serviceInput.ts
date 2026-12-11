import type { FillDocument } from '../../src/shared/aiFillPrompt'
import type { FillFact } from '../../src/shared/aiServiceFill'

/** The hosted service takes facts, not whole papers: each case paper becomes one fact named after it. */
export function documentsAsFacts(documents: FillDocument[]): FillFact[] {
  return documents
    .filter(d => d.text.trim())
    .map((d, i) => ({ id: `doc${i + 1}`, text: d.text.trim(), source: d.title }))
}
