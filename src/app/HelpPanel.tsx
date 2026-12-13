import { useEffect, useRef, useState } from 'react'
import { AccessCodeStep } from '../shared/AccessCodeStep'
import { useNotice } from '../shared/notice/NoticeContext'
import { Button, Icon } from '../shared/pdf-ui'

/** "Change access code": the access code step inside Help. Leaving it puts the keyboard back on its button. */
function ChangeCode() {
  const [changing, setChanging] = useState(false)
  const { say } = useNotice()
  const button = useRef<HTMLButtonElement>(null)
  const back = useRef(false)
  useEffect(() => {
    if (!changing && back.current) button.current?.focus()
    back.current = changing
  }, [changing])
  if (!changing) return <Button ref={button} icon="lock" tone="quiet" onClick={() => setChanging(true)}>Change access code</Button>
  return (
    <>
      <h3 className="ph-step-title">Change access code</h3>
      <AccessCodeStep onCancel={() => setChanging(false)}
        onDone={() => { setChanging(false); say({ text: 'Your access code is saved.', tone: 'success' }) }} />
    </>
  )
}

/** The five Help lines from the mockup, pointing at where each thing is today, then Change access code. */
export function HelpPanel() {
  return (
    <div className="ph-help">
      <p><strong>Fill</strong> writes in what your papers show. If it isn’t sure, it asks you.</p>
      <p><strong>Tap a box</strong> on the paper to type in it. The <strong>•••</strong> button has Pages, and ways to add text, a checkmark, or a date anywhere.</p>
      <p><strong>Not sure?</strong> Tap “I don’t know” or “I’ll find it later.” Send shows what is still empty.</p>
      <p><strong>Sign</strong> adds your signature. <strong>Send</strong> saves your PDF. Its More button has Email, pictures and Word.</p>
      <p><Icon name="lock" /> Private numbers stay on this device.</p>
      <ChangeCode />
    </div>
  )
}
