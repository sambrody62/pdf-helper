import { useCallback, useState } from 'react'
import { AiServiceError, extractFacts, getAccessCode } from '../../shared/aiService'
import { savePages, type StoredDocument } from '../../shared/factStore'
import { loadDetails } from '../../shared/myDetails'
import { readDocumentInput } from '../../shared/paperInput'
import { pageTexts, type DocInput } from '../../shared/paperRules'
import { hideOnPaper } from '../../shared/privateNumbers'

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

type Hide = (text: string) => string

/** A typed PDF's words with private numbers hidden; pictures as they are. */
const hideInput = (input: DocInput, hide: Hide): DocInput =>
  'text' in input ? { ...input, text: hide(input.text), pages: input.pages.map(hide) } : input

/** Send one paper to the AI once and hold the facts it found until she checks them. */
export function useReadDocument(doc: StoredDocument) {
  const [state, setState] = useState<ReadState>({ step: 'idle' })

  const read = useCallback(async () => {
    if (!getAccessCode()) { setState({ step: 'needCode' }); return }
    setState({ step: 'reading' })
    const details = loadDetails()
    const hide = (text: string) => hideOnPaper(text, details)
    let input, extracted
    try {
      input = hideInput(await readDocumentInput(doc), hide)
    } catch {
      setState({ step: 'error', message: CANT_OPEN })
      return
    }
    try {
      const title = hide(doc.title)
      const req = 'text' in input ? { title, text: input.text } : { title, images: input.images }
      extracted = await extractFacts(req)
    } catch (e) {
      const err = e instanceof AiServiceError ? e : new AiServiceError('upstream')
      setState(err.code === 'code' ? { step: 'needCode' } : { step: 'error', message: err.message })
      return
    }
    const pages = pageTexts(input, extracted).map(p => ({ ...p, text: hide(p.text) }))
    try {
      if (pages.length) await savePages(doc.id, pages)
    } catch {
      setState({ step: 'error', message: CANT_SAVE })
      return
    }
    const found = extracted.facts.map(f => ({ ...f, text: hide(f.text) }))
    setState({ step: 'review', found, skippedPages: input.skippedPages })
  }, [doc])

  const reset = useCallback(() => setState({ step: 'idle' }), [])

  return { state, read, reset }
}
