import { DocProvider } from './shared/DocContext'
import { EscapeRoot } from './app/EscapeRoot'
import { NoticeProvider } from './shared/notice/NoticeContext'
import { PanelProvider } from './shared/panels/PanelContext'
import { Workspace } from './app/Workspace'

export default function App() {
  return (
    <div className="ph-theme">
      <DocProvider>
        <EscapeRoot>
          <NoticeProvider>
            <PanelProvider>
              <Workspace />
            </PanelProvider>
          </NoticeProvider>
        </EscapeRoot>
      </DocProvider>
    </div>
  )
}
