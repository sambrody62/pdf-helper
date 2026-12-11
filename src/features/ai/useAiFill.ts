import { useCallback, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from '../../shared/pdfjs'
import { readAiFields, type AiField } from './describeFields'
import { askForFill } from './helperClient'
import { detailsForAi, loadDetails } from './details'

export interface Suggestion {
  field: AiField
  value: string | boolean
  use: boolean
  /** A guess she should look at (today's date, her age). */
  check?: boolean
}

export type AiFillState =
  | { step: 'working'; text: string }
  | { step: 'review'; rows: Suggestion[] }
  | { step: 'message'; text: string; canRetry: boolean }

export const NO_BOXES = 'This PDF has no boxes to fill. Use Type text instead.'
const NOTHING = "The AI didn't find anything to fill from your details. Add more in \"My details\" and try again."
export const CANT_READ = "We couldn't read the boxes on this PDF. Try again, or use Type text instead."
export const NOT_READY = 'The PDF is still opening. Try again in a moment.'

/**
 * Reads the boxes, asks the helper, and turns the answer into rows to review.
 * A new run, or the panel closing, cancels the run before it.
 */
export function useAiFill(pdf: PDFDocumentProxy | null, sources: number[]) {
  const [state, setState] = useState<AiFillState>({ step: 'working', text: 'Reading the form…' })
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  const run = useCallback(async () => {
    current.current?.abort()
    const stop = new AbortController()
    current.current = stop
    const show = (s: AiFillState) => { if (!stop.signal.aborted) setState(s) }
    if (!pdf) return show({ step: 'message', text: NOT_READY, canRetry: true })
    show({ step: 'working', text: 'Reading the form…' })
    let fields: AiField[]
    try {
      fields = await readAiFields(pdf, sources)
    } catch {
      return show({ step: 'message', text: CANT_READ, canRetry: true })
    }
    try {
      if (fields.every(f => f.readOnly)) return show({ step: 'message', text: NO_BOXES, canRetry: false })
      show({ step: 'working', text: 'The AI is filling in your answers. This can take a minute…' })
      const values = await askForFill(fields, detailsForAi(loadDetails()), undefined, stop.signal)
      const rows = fields
        .filter(f => values[f.name] !== undefined)
        .map(f => ({ field: f, value: values[f.name], use: true }))
      show(rows.length ? { step: 'review', rows } : { step: 'message', text: NOTHING, canRetry: true })
    } catch (e) {
      const err = e as Error & { canRetry?: boolean }
      show({ step: 'message', text: err.message, canRetry: err.canRetry !== false })
    }
  }, [pdf, sources])

  const setRows = useCallback((rows: Suggestion[]) => setState({ step: 'review', rows }), [])
  return { state, run, setRows }
}
