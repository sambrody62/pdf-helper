import { useRef } from 'react'
import { DocProvider, useDoc } from './shared/DocContext'
import { OpenScreen, OpenFileButton, CloseFileButton, FileHost, PageList } from './features/viewer'
import { FillTools, FormFieldLayer, OverlayLayer } from './features/fill'
import { SignButton } from './features/signatures'
import { PageSidebar } from './features/pages'
import { SaveButton } from './features/export'
import { EmailButton } from './features/email'
import { AiFillButton, FillDetailsButton, MyDetailsButton } from './features/ai'
import { DocumentsButton } from './features/documents'
import { EscapeRoot } from './app/EscapeRoot'

function Workspace() {
  const { state } = useDoc()
  const desk = useRef<HTMLElement>(null)
  if (!state.doc) return <OpenScreen />
  return (
    <FileHost>
    <div className="app">
      <header className="toolbar" role="toolbar" aria-label="Tools">
        <OpenFileButton />
        <CloseFileButton />
        <span className="toolbar-gap" />
        <FillTools />
        <SignButton />
        <AiFillButton />
        <FillDetailsButton />
        <MyDetailsButton />
        <DocumentsButton />
        <span className="toolbar-gap" />
        <SaveButton />
        <EmailButton />
      </header>
      <div className="workspace">
        <PageSidebar />
        <main className="pages" ref={desk}>
          <PageList
            scrollRoot={desk}
            renderLayers={(page, size) => (
              <>
                <FormFieldLayer page={page} size={size} />
                <OverlayLayer page={page} size={size} />
              </>
            )}
          />
        </main>
      </div>
    </div>
    </FileHost>
  )
}

export default function App() {
  return (
    <DocProvider>
      <EscapeRoot>
        <Workspace />
      </EscapeRoot>
    </DocProvider>
  )
}
