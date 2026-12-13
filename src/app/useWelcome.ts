import { useEffect } from 'react'
import { listDocuments, listFacts } from '../shared/factStore'
import { hasDetails, loadDetails } from '../shared/myDetails'
import { usePanels } from '../shared/panels/PanelContext'

const KEY = 'ph-welcomed'

/** Not welcomed yet. Storage that throws (blocked site data) counts as not yet. */
function notWelcomed(): boolean {
  try { return localStorage.getItem(KEY) === null } catch { return true }
}

function markWelcomed() {
  // Blocked storage only means Welcome shows again next time.
  try { localStorage.setItem(KEY, '1') } catch { /* nothing to do */ }
}

/** She already saved details, papers or facts. A store that can't be read counts as nothing saved. */
async function savedSomething(): Promise<boolean> {
  if (hasDetails(loadDetails())) return true
  try {
    const [docs, facts] = await Promise.all([listDocuments(), listFacts()])
    return docs.length > 0 || facts.length > 0
  } catch {
    return false
  }
}

/** Opens Welcome once, the first time a PDF is open, unless she already saved something. Either way it never asks again. */
export function useWelcome() {
  const { show } = usePanels()
  useEffect(() => {
    if (!notWelcomed()) return
    let live = true
    void savedSomething().then(saved => {
      if (!live) return
      markWelcomed()
      if (!saved) show({ id: 'welcome' })
    })
    return () => { live = false }
  }, [show])
}
