import { useCallback, useState } from 'react'
import { AccessCodeDialog } from '../../shared/AccessCodeDialog'
import { AiDialog } from './AiDialog'
import { AiFillPanel } from './AiFillPanel'

/** The "Fill with AI" window without a button. The first time, it asks for the access code. */
export function AiFillHost({ onClose }: { onClose: () => void }) {
  const [stage, setStage] = useState<'open' | 'code'>('open')
  const needCode = useCallback(() => setStage('code'), [])
  if (stage === 'code') return <AccessCodeDialog onDone={() => setStage('open')} onCancel={onClose} />
  return (
    <AiDialog title="Fill with AI" onClose={onClose} side>
      <AiFillPanel onClose={onClose} onNeedCode={needCode} />
    </AiDialog>
  )
}

/** "Fill with AI" button plus its window. */
export function AiFillButton() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Fill with AI</button>
      {open && <AiFillHost onClose={close} />}
    </>
  )
}
