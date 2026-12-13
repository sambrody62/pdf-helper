import { DocProvider } from './shared/DocContext'
import { EscapeRoot } from './app/EscapeRoot'
import { FillProvider } from './features/ai'
import { NoticeProvider } from './shared/notice/NoticeContext'
import { PanelProvider } from './shared/panels/PanelContext'
import { ZoomProvider } from './shared/ZoomContext'
import { Workspace } from './app/Workspace'

export default function App() {
  return (
    <div className="ph-theme">
      <DocProvider>
        <EscapeRoot>
          <NoticeProvider>
            <PanelProvider>
              <FillProvider>
                <ZoomProvider><Workspace /></ZoomProvider>
              </FillProvider>
            </PanelProvider>
          </NoticeProvider>
        </EscapeRoot>
      </DocProvider>
    </div>
  )
}
