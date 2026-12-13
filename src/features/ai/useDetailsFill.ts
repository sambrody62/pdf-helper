import { useCallback, useEffect, useRef, useState } from 'react'
import { matchDetails } from '../../shared/matchDetails'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { readAiFields, type AiField } from './describeFields'
import { hasDetails, loadDetails } from '../../shared/myDetails'
import { CANT_READ, NO_BOXES, NOT_READY, type Suggestion } from './useAiFill'

export type DetailsFillState =
  | { step: 'working' }
  /** She has saved no details yet. */
  | { step: 'empty' }
  | { step: 'review'; rows: Suggestion[]; twoPeople: boolean }
  | { step: 'message'; text: string; twoPeople?: boolean; canRetry?: boolean }

export const NOTHING = "We didn't find boxes for your details on this form."

/** Reads the boxes and matches them to her saved details. No AI and no internet. */
export function useDetailsFill(pdf: PDFDocumentProxy | null, sources: number[]) {
  const [state, setState] = useState<DetailsFillState>({ step: 'working' })
  const latest = useRef(0)
  useEffect(() => () => { latest.current++ }, [])

  const run = useCallback(async () => {
    const id = ++latest.current
    const show = (s: DetailsFillState) => { if (id === latest.current) setState(s) }
    if (!pdf) return show({ step: 'message', text: NOT_READY, canRetry: true })
    const details = loadDetails()
    if (!hasDetails(details)) return show({ step: 'empty' })
    show({ step: 'working' })
    let fields: AiField[]
    try {
      fields = await readAiFields(pdf, sources)
    } catch {
      return show({ step: 'message', text: CANT_READ, canRetry: true })
    }
    if (fields.every(f => f.readOnly)) return show({ step: 'message', text: NO_BOXES })
    const { proposals, twoPeople } = matchDetails(fields, details)
    const byName = new Map(fields.map(f => [f.name, f]))
    const rows: Suggestion[] = proposals.map(p => ({ field: byName.get(p.name)!, value: p.value, use: true, check: p.confidence === 'check', source: { kind: 'details' } }))
    show(rows.length ? { step: 'review', rows, twoPeople } : { step: 'message', text: NOTHING, twoPeople })
  }, [pdf, sources])

  const setRows = useCallback((rows: Suggestion[]) => setState(s => (s.step === 'review' ? { ...s, rows } : s)), [])
  return { state, run, setRows }
}
