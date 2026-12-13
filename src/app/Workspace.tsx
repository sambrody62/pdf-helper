import { useRef } from 'react'
import { useDoc } from '../shared/DocContext'
import { OpenScreen, FileHost, PageList, useFileActions } from '../features/viewer'
import { FormFieldLayer, OverlayLayer } from '../features/fill'
import { PageSidebar } from '../features/pages'
import { SaveHost } from '../features/export'
import { BridgeHosts } from './BridgeHosts'
import { Dock } from './Dock'
import { Header } from './Header'
import { menuItems } from './menuItems'
import { useBridge } from './useBridge'
import { useFocusRescue } from './useFocusRescue'

const moreButton = () => document.querySelector<HTMLElement>('.ph-menu-trigger')

function OpenDocument({ name }: { name: string }) {
  const { dispatch } = useDoc()
  const { pick, askClose } = useFileActions()
  const desk = useRef<HTMLElement>(null)
  const bridge = useBridge(moreButton)
  const items = menuItems({ pick, askClose, show: bridge.show, setTool: tool => dispatch({ type: 'setTool', tool }) })

  return (
    <div className="ph-workspace">
      <Header fileName={name} items={items} />
      <div className="ph-body">
        <PageSidebar />
        <main className="ph-desk" ref={desk}>
          <div className="ph-stage">
            <PageList
              scrollRoot={desk}
              renderLayers={(page, size) => (
                <>
                  <FormFieldLayer page={page} size={size} />
                  <OverlayLayer page={page} size={size} />
                </>
              )}
            />
          </div>
        </main>
      </div>
      <Dock show={bridge.show} />
      <BridgeHosts open={bridge.open} onClose={bridge.close} />
      <SaveHost />
    </div>
  )
}

/** The paper-first frame: header, desk (the one scroller) and dock, or the Open screen inside it. */
export function Workspace() {
  const { state } = useDoc()
  useFocusRescue(state.tool.kind !== 'select', state.doc !== null)
  if (!state.doc) {
    return (
      <div className="ph-workspace">
        <Header />
        <main className="ph-desk"><OpenScreen /></main>
      </div>
    )
  }
  return <FileHost><OpenDocument name={state.doc.name} /></FileHost>
}
