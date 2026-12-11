import { useCallback, useEffect, useState } from 'react'
import * as db from './signatureDb'
import type { NewSignature, SavedSignature } from './types'

const CANT_OPEN = "We couldn't open your saved signatures. Close the app and open it again."
const CANT_SAVE = "We couldn't save that change. Try again."

/** Saved signatures from this Chromebook, plus ways to change them. */
export function useSavedSignatures() {
  const [list, setList] = useState<SavedSignature[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setList(await db.listSignatures())
    } catch {
      setError(CANT_OPEN)
      setList([])
    }
  }, [])

  useEffect(() => { void reload() }, [reload])

  const change = useCallback(async <T,>(work: () => Promise<T>): Promise<T | null> => {
    try {
      const result = await work()
      setError(null)
      await reload()
      return result
    } catch {
      setError(CANT_SAVE)
      return null
    }
  }, [reload])

  return {
    list,
    error,
    add: (sig: NewSignature) => change(() => db.addSignature(sig)),
    addMany: (sigs: NewSignature[]) => change(async () => { for (const s of sigs) await db.addSignature(s); return sigs.length }),
    rename: (id: string, name: string) => change(() => db.renameSignature(id, name)),
    remove: (id: string) => change(() => db.deleteSignature(id)),
  }
}

export type SavedSignatures = ReturnType<typeof useSavedSignatures>
