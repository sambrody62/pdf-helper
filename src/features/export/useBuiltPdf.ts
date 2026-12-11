import { useEffect, useState } from 'react'
import { buildPdf } from '../../shared/buildPdf'
import type { OpenDoc } from '../../shared/types'

export type Built =
  | { status: 'building' }
  | { status: 'ready'; bytes: Uint8Array }
  | { status: 'error' }

/** Build the finished PDF for this document (again whenever it changes). */
export function useBuiltPdf(doc: OpenDoc): Built {
  const [built, setBuilt] = useState<Built>({ status: 'building' })
  useEffect(() => {
    let alive = true
    setBuilt({ status: 'building' })
    buildPdf(doc).then(
      bytes => { if (alive) setBuilt({ status: 'ready', bytes }) },
      () => { if (alive) setBuilt({ status: 'error' }) },
    )
    return () => { alive = false }
  }, [doc])
  return built
}
