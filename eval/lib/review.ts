import type { FillAnswer } from '../../src/shared/aiFillAnswer'
import { answerable, buildFillRequest, fieldId, type FillInput, type FillRequest } from '../../src/shared/aiFillPrompt'

const REVIEW = `

A first pass already answered this form; its answers are in <first_pass>, by box id. Check the whole form, box by box, against the facts and the rules above. Keep the answers that are right, fix wrong ones, add boxes it missed and drop boxes it should have left empty. Reply with the full final answer list, not only the changes.`

/** The first pass's answers and unsure boxes, by the ids the prompt uses. */
function firstPass(input: FillInput, draft: FillAnswer): string {
  const ids = new Map(answerable(input.fields).map((f, i) => [f.name, fieldId(i)]))
  const lines = Object.entries(draft.values)
    .filter(([name]) => ids.has(name))
    .map(([name, v]) => `${ids.get(name)}: ${v}`)
  const unsure = draft.unsure.map(n => ids.get(n)).filter(Boolean).join(', ')
  return `<first_pass>\n${lines.join('\n') || '(nothing filled)'}\nunsure: ${unsure || '(none)'}\n</first_pass>`
}

/** A second model checks the whole form with the first model's answers and may change any of them. */
export function reviewRequest(input: FillInput, draft: FillAnswer): FillRequest {
  const req = buildFillRequest(input)
  return { ...req, system: req.system + REVIEW, user: `${req.user}\n${firstPass(input, draft)}` }
}
