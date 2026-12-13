import { useCallback, useEffect, useState } from 'react'
import { AiServiceError, extractFacts, getAccessCode } from './aiService'
import { addFormNote, deleteFormNote, formKeyFor, listFormNotes, subscribeFormNotes, type FormNote } from './formNotes'
import { readDocumentInput } from './paperInput'
import { fileKind, pageTexts, titleFor } from './paperRules'
import { loadDetails } from './myDetails'
import { hideOnPaper } from './privateNumbers'

export type AddState =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'needCode'; file: File }
  | { step: 'error'; message: string }

const NOT_A_PAPER = "That file isn't a PDF or a picture. Pick a PDF or a photo."
const CANT_OPEN = "We couldn't open this file. Try a different PDF or photo, or write a note."
const NO_WORDS = "We couldn't find any words in this file. Try a clearer picture, or write a note."
const CANT_SAVE = "We couldn't save that. Try again."
const CANT_LOAD = "We couldn't open this form's instructions. Close the app and open it again."

/** Her saved numbers (any format) and any other SSN, hidden before words are sent or kept. */
const hideHers = (text: string) => hideOnPaper(text, loadDetails())

/** This form's saved notes (null while loading), kept up to date. */
export function useNotesFor(formBytes: Uint8Array) {
  const [formKey, setFormKey] = useState<string | null>(null)
  const [notes, setNotes] = useState<FormNote[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    let key: string | null = null
    const reload = async () => {
      try {
        key ??= await formKeyFor(formBytes)
        const list = await listFormNotes(key)
        if (live) { setFormKey(key); setNotes(list) }
      } catch {
        if (live) { setLoadError(CANT_LOAD); setNotes([]) }
      }
    }
    void reload()
    const stop = subscribeFormNotes(() => { void reload() })
    return () => { live = false; stop() }
  }, [formBytes])

  return { formKey, notes, loadError }
}

/** A file's words page by page: a typed PDF read here, or pictures written out by the AI. */
async function pagesOf(file: File, kind: 'pdf' | 'image', title: string) {
  let input
  try {
    input = await readDocumentInput({ kind, blob: file })
  } catch {
    throw new Error(CANT_OPEN)
  }
  if ('pages' in input) return pageTexts(input)
  return pageTexts(input, await extractFacts({ title, images: input.images }))
}

/** A form's instructions: list them, add a file or a typed note, remove one. */
export function useFormNotes(formBytes: Uint8Array) {
  const { formKey, notes, loadError } = useNotesFor(formBytes)
  const [state, setState] = useState<AddState>({ step: 'idle' })

  const save = useCallback(async (note: Omit<FormNote, 'id' | 'addedAt' | 'formKey'>) => {
    try {
      if (!formKey) throw new Error('form not ready')
      const pages = note.pages.map(p => ({ ...p, text: hideHers(p.text) }))
      await addFormNote({ ...note, title: hideHers(note.title), pages, formKey })
      setState({ step: 'idle' })
      return true
    } catch {
      setState({ step: 'error', message: CANT_SAVE })
      return false
    }
  }, [formKey])

  /** True once the file's words are saved for this form. */
  const addFile = useCallback(async (file: File): Promise<boolean> => {
    const kind = fileKind(file)
    if (!kind) { setState({ step: 'error', message: NOT_A_PAPER }); return false }
    if (kind === 'image' && !getAccessCode()) { setState({ step: 'needCode', file }); return false }
    setState({ step: 'reading' })
    const title = hideHers(titleFor(file.name))
    try {
      const pages = await pagesOf(file, kind, title)
      if (!pages.length) { setState({ step: 'error', message: NO_WORDS }); return false }
      return await save({ kind: 'file', title, blob: file, pages })
    } catch (e) {
      if (e instanceof AiServiceError && e.code === 'code') { setState({ step: 'needCode', file }); return false }
      setState({ step: 'error', message: e instanceof Error ? e.message : CANT_OPEN })
      return false
    }
  }, [save])

  const addNote = useCallback((text: string) =>
    save({ kind: 'note', title: 'Your note', pages: [{ page: 1, text: text.trim() }] }), [save])

  const remove = useCallback(async (id: string) => {
    try { await deleteFormNote(id) } catch { setState({ step: 'error', message: CANT_SAVE }) }
  }, [])

  const reset = useCallback(() => setState({ step: 'idle' }), [])

  return { notes, state, error: loadError, addFile, addNote, remove, reset }
}
