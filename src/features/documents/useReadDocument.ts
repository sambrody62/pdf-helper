import { useCallback, useState } from 'react'
import { AiServiceError, extractFacts, getAccessCode } from '../../shared/aiService'
import { savePages, type StoredDocument } from '../../shared/factStore'
import { readDocumentInput } from '../../shared/paperInput'
import { hidePrivate, pageTexts } from '../../shared/paperRules'

/** A fact the AI found, before she checks it. */
export interface Found { text: string; page?: number }

export type ReadState =
  | { step: 'idle' }
  | { step: 'needCode' }
  | { step: 'reading' }
  | { step: 'review'; found: Found[]; skippedPages: number }
  | { step: 'error'; message: string }

const CANT_OPEN = "We couldn't open this paper. Delete it and add it again, or type the facts in yourself."
const CANT_SAVE = "We couldn't save this paper's words. Try again."

/** Send one paper to the AI once and hold the facts it found until she checks them. */
export function useReadDocument(doc: StoredDocument) {
  const [state, setState] = useState<ReadState>({ step: 'idle' })

  const read = useCallback(async () => {
    if (!getAccessCode()) { setState({ step: 'needCode' }); return }
    setState({ step: 'reading' })
    let input, extracted
    try {
      input = await readDocumentInput(doc)
    } catch {
      setState({ step: 'error', message: CANT_OPEN })
      return
    }
    try {
      const req = 'text' in input ? { title: doc.title, text: input.text } : { title: doc.title, images: input.images }
      extracted = await extractFacts(req)
    } catch (e) {
      const err = e instanceof AiServiceError ? e : new AiServiceError('upstream')
      setState(err.code === 'code' ? { step: 'needCode' } : { step: 'error', message: err.message })
      return
    }
    const pages = pageTexts(input, extracted)
    try {
      if (pages.length) await savePages(doc.id, pages)
    } catch {
      setState({ step: 'error', message: CANT_SAVE })
      return
    }
    const found = extracted.facts.map(f => ({ ...f, text: hidePrivate(f.text) }))
    setState({ step: 'review', found, skippedPages: input.skippedPages })
  }, [doc])

  const reset = useCallback(() => setState({ step: 'idle' }), [])

  return { state, read, reset }
}
