import { useEffect, useState } from 'react'
import { useDoc } from './DocContext'
import { readFormData, type FormData } from './formFields'
import type { PDFDocumentProxy } from './pdfjs'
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

function useFormData(): FormData | null {
  const { pdf } = useDoc()
  const [data, setData] = useState<{ pdf: PDFDocumentProxy; data: FormData } | null>(null)
  useEffect(() => {
    if (!pdf) return
    let alive = true
    formData(pdf).then(d => { if (alive) setData({ pdf, data: d }) })
    return () => { alive = false }
  }, [pdf])
  return pdf && data?.pdf === pdf ? data.data : null
}

/** Real form boxes of the open PDF; null while loading. */
export function useFormFields(): FormField[] | null {
  return useFormData()?.fields ?? null
}

/** Values already saved in the open PDF's form boxes; null while loading. */
export function useFormValues(): FieldValues | null {
  return useFormData()?.values ?? null
}
