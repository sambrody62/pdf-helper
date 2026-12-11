import { useCallback, useSyncExternalStore } from 'react'
import { getAccessCode, onAccessCodeChange, setAccessCode } from './aiService'

/** The saved AI access code (null when none), kept up to date everywhere in the app. */
export function useAccessCode() {
  const code = useSyncExternalStore(onAccessCodeChange, getAccessCode)
  const save = useCallback((next: string) => setAccessCode(next), [])
  const forget = useCallback(() => setAccessCode(null), [])
  return { code, save, forget }
}
