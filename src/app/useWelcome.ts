import { useEffect } from 'react'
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

/** Opens Welcome once, the first time a PDF is open, unless she already saved her details. */
export function useWelcome() {
  const { show } = usePanels()
  useEffect(() => {
    if (!notWelcomed() || hasDetails(loadDetails())) return
    markWelcomed()
    show({ id: 'welcome' })
  }, [show])
}
