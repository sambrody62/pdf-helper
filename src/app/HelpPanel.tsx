import { useEffect, useRef, useState } from 'react'
import { AccessCodeStep } from '../shared/AccessCodeStep'
import { getAccessCode } from '../shared/aiService'
import { readPicturesChoice, setReadPicturesChoice } from '../shared/photoReadChoice'
import { useNotice } from '../shared/notice/NoticeContext'
import { Button, Icon } from '../shared/pdf-ui'

const NEW_CODE = "Type the new access code. Ask the person who set up this app if you don't have it."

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
  // Escape cancels just this step, not the whole Help panel.
  return (
    <div onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setChanging(false) } }}>
      <h3 className="ph-step-title">Change access code</h3>
      <AccessCodeStep onCancel={() => setChanging(false)} intro={getAccessCode() ? NEW_CODE : undefined}
        onDone={() => { setChanging(false); say({ text: 'Your access code is saved.', tone: 'success' }) }} />
    </div>
  )
}

/** Once she answered "Read the picture", she can have it asked again. */
function AskAgain() {
  const [answered, setAnswered] = useState(() => readPicturesChoice() !== null)
  const [forgot, setForgot] = useState(false)
  if (forgot) return <p role="status">We’ll ask before the AI reads a picture.</p>
  if (!answered) return null
  const forget = () => { setReadPicturesChoice(null); setAnswered(false); setForgot(true) }
  return <Button tone="quiet" onClick={forget}>Ask before reading a picture</Button>
}

/** The five Help lines from the mockup, pointing at where each thing is, then Change access code. */
export function HelpPanel() {
  return (
    <div className="ph-help">
      <p><strong>Fill</strong> writes in what your papers show. If it isn’t sure, it asks you.</p>
      <p><strong>Tap a box</strong> on the paper to type in it. Tap a blank spot to add text, a checkmark, or the date. Date boxes have a Use today button. Tap the page count, or pinch, for Pages.</p>
      <p><strong>Not sure?</strong> Tap “I don’t know” or “I’ll find it later.” Send shows what is still empty.</p>
      <p><strong>Sign</strong> adds your signature. <strong>Send</strong> saves your PDF. Its More button has Email, pictures and Word.</p>
      <p><Icon name="lock" /> Private numbers stay on this device.</p>
      <ChangeCode />
      <AskAgain />
    </div>
  )
}
