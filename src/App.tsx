import { DocProvider } from './shared/DocContext'
import { EscapeRoot } from './app/EscapeRoot'
import { PanelProvider } from './shared/panels/PanelContext'
import { Workspace } from './app/Workspace'

export default function App() {
  return (
    <div className="ph-theme">
      <DocProvider>
        <EscapeRoot>
          <PanelProvider>
            <Workspace />
          </PanelProvider>
        </EscapeRoot>
      </DocProvider>
    </div>
  )
}
