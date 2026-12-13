import { useEffect, type ReactNode } from 'react'
import { render } from '@testing-library/react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import type { DocState } from '../../shared/types'
import { PanelProvider } from '../../shared/panels/PanelContext'

/** Opens a fake `pageCount`-page document and keeps the latest state in `box`. */
function Opener({ pageCount, box }: { pageCount: number; box: { state: DocState | null } }) {
  const { state, dispatch } = useDoc()
  box.state = state
  useEffect(() => {
    dispatch({ type: 'open', name: 'lease.pdf', bytes: new Uint8Array([1]), pageCount })
  }, [dispatch, pageCount])
  return null
}

export function renderWithDoc(ui: ReactNode, pageCount = 3) {
  const box: { state: DocState | null } = { state: null }
  const result = render(
    <DocProvider>
      <PanelProvider>
        <Opener pageCount={pageCount} box={box} />
        {ui}
      </PanelProvider>
    </DocProvider>,
  )
  return { ...result, state: () => box.state!, pageIds: () => box.state!.doc!.pages.map(p => p.id) }
}
