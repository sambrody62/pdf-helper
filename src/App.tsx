import { DocProvider } from './shared/DocContext'
import { EscapeRoot } from './app/EscapeRoot'
import { Workspace } from './app/Workspace'

export default function App() {
  return (
    <div className="ph-theme">
      <DocProvider>
        <EscapeRoot>
          <Workspace />
        </EscapeRoot>
      </DocProvider>
    </div>
  )
}
