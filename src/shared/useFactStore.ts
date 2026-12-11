import { useCallback, useEffect, useState } from 'react'
import { listDocuments, listFacts, subscribe, type Fact, type StoredDocument } from './factStore'

const CANT_OPEN = "We couldn't open your saved papers. Close the app and open it again."
const CANT_SAVE = "We couldn't save that change. Try again."

/** Saved documents and facts (null while loading), kept up to date with every change. */
export function useFactStore() {
  const [documents, setDocuments] = useState<StoredDocument[] | null>(null)
  const [facts, setFacts] = useState<Fact[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const reload = async () => {
      try {
        const [d, f] = await Promise.all([listDocuments(), listFacts()])
        if (live) { setDocuments(d); setFacts(f) }
      } catch {
        if (live) { setError(CANT_OPEN); setDocuments([]); setFacts([]) }
      }
    }
    void reload()
    const stop = subscribe(() => { void reload() })
    return () => { live = false; stop() }
  }, [])

  /** Run a store change; on failure show a plain message and return null. */
  const change = useCallback(async <T,>(work: () => Promise<T>): Promise<T | null> => {
    try {
      const result = await work()
      setError(null)
      return result
    } catch {
      setError(CANT_SAVE)
      return null
    }
  }, [])

  return { documents, facts, error, change }
}

/** Just the saved facts, for AI fill. Empty until loaded. */
export function useFacts(): Fact[] {
  return useFactStore().facts ?? []
}
