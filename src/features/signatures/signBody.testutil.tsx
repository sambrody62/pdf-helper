import { useEffect } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { renderWithEscape } from '../../shared/escape/testUtils'
import { SignBody } from './SignBody'

/** Opens the Sign panel and shows the tool and the open panel, the way the app would see them. */
function Probe() {
  const { state } = useDoc()
  const { panel, show } = usePanels()
  useEffect(() => { show({ id: 'sign' }) }, [show])
  return (
    <>
      <span aria-label="tool">{JSON.stringify(state.tool)}</span>
      <span aria-label="open panel">{panel?.id ?? 'none'}</span>
    </>
  )
}

/** `SignBody` inside the document, panel and Escape providers, as `PanelHost` mounts it. */
export function renderSignBody() {
  return renderWithEscape(<DocProvider><PanelProvider><Probe /><SignBody /></PanelProvider></DocProvider>)
}
