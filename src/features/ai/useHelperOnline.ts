import { useEffect, useState } from 'react'
import { isHelperUp } from './helperClient'

const EVERY_MS = 30_000

/**
 * True while the local AI helper answers, false when it doesn't, null until
 * the first check is back. Checked on load and every 30 s.
 */
export function useHelperOnline(): boolean | null {
  const [up, setUp] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    const check = () => { isHelperUp().then(v => { if (alive) setUp(v) }) }
    check()
    const timer = setInterval(check, EVERY_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [])
  return up
}
