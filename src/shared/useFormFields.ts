import { useEffect, useMemo, useState } from 'react'
import { useDoc } from './DocContext'
import { readFormData, type FormData } from './formFields'
import type { PDFDocumentProxy } from './pdfjs'
import type { SignLine } from './blankLines'
import { readBlanks, readSignLines, type PhotoReadings } from './readBlanks'
import type { FieldValues, FormField } from './types'

const EMPTY: FormData = { fields: [], values: {} }
const cache = new WeakMap<PDFDocumentProxy, Promise<FormData>>()

function formData(pdf: PDFDocumentProxy): Promise<FormData> {
  let p = cache.get(pdf)
  if (!p) {
    // A PDF whose boxes can't be read is treated as having no boxes.
    p = readFormData(pdf).catch(() => EMPTY)
    cache.set(pdf, p)
  }
  return p
}

// A PDF whose blank lines can't be read is treated as having none.
const blankLines = (pdf: PDFDocumentProxy, readings?: PhotoReadings) => readBlanks(pdf, readings).catch((): FormField[] => [])
const signLines = (pdf: PDFDocumentProxy, readings?: PhotoReadings) => readSignLines(pdf, readings).catch((): SignLine[] => [])

/**
 * What `read` gives for the open PDF; null while it is still reading. `readings`: the AI's readings of photo
 * pages from this visit; when they change, the last answer shows until the new one is read.
 */
function useRead<T>(read: (pdf: PDFDocumentProxy, readings?: PhotoReadings) => Promise<T>, readings?: PhotoReadings): T | null {
  const { pdf } = useDoc()
  const [data, setData] = useState<{ pdf: PDFDocumentProxy; data: T } | null>(null)
  useEffect(() => {
    if (!pdf) return
    let alive = true
    read(pdf, readings).then(d => { if (alive) setData({ pdf, data: d }) })
    return () => { alive = false }
  }, [pdf, read, readings])
  return pdf && data?.pdf === pdf ? data.data : null
}

const useReadings = (): PhotoReadings => useDoc().state.doc?.photoRead

/**
 * Form boxes of the open PDF: the real ones, then blank lines to write on
 * (added when found, which can take longer). Null while the real ones load.
 */
export function useFormFields(): FormField[] | null {
  const real = useRead(formData)?.fields
  const blanks = useRead(blankLines, useReadings())
  return useMemo(() => (real ? [...real, ...(blanks ?? [])] : null), [real, blanks])
}

/** Values already saved in the open PDF's form boxes; null while loading. */
export function useFormValues(): FieldValues | null {
  return useRead(formData)?.values ?? null
}

/** Lines to sign on in the open PDF (found with the blank lines); null while they are read. */
export function useSignLines(): SignLine[] | null {
  return useRead(signLines, useReadings())
}
