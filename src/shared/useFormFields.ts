import { useEffect, useMemo, useState } from 'react'
import { useDoc } from './DocContext'
import { readFormData, type FormData } from './formFields'
import type { PDFDocumentProxy } from './pdfjs'
import type { SignLine } from './blankLines'
import { readBlanks, readSignLines } from './readBlanks'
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
const blankLines = (pdf: PDFDocumentProxy) => readBlanks(pdf).catch((): FormField[] => [])
const signLines = (pdf: PDFDocumentProxy) => readSignLines(pdf).catch((): SignLine[] => [])

/** What `read` gives for the open PDF; null while it is still reading. */
function useRead<T>(read: (pdf: PDFDocumentProxy) => Promise<T>): T | null {
  const { pdf } = useDoc()
  const [data, setData] = useState<{ pdf: PDFDocumentProxy; data: T } | null>(null)
  useEffect(() => {
    if (!pdf) return
    let alive = true
    read(pdf).then(d => { if (alive) setData({ pdf, data: d }) })
    return () => { alive = false }
  }, [pdf, read])
  return pdf && data?.pdf === pdf ? data.data : null
}

/**
 * Form boxes of the open PDF: the real ones, then blank lines to write on
 * (added when found, which can take longer). Null while the real ones load.
 */
export function useFormFields(): FormField[] | null {
  const real = useRead(formData)?.fields
  const blanks = useRead(blankLines)
  return useMemo(() => (real ? [...real, ...(blanks ?? [])] : null), [real, blanks])
}

/** Values already saved in the open PDF's form boxes; null while loading. */
export function useFormValues(): FieldValues | null {
  return useRead(formData)?.values ?? null
}

/** Lines to sign on in the open PDF (found with the blank lines); null while they are read. */
export function useSignLines(): SignLine[] | null {
  return useRead(signLines)
}
