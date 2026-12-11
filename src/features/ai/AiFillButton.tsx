import { useCallback, useState } from 'react'
import { AccessCodeDialog } from '../../shared/AccessCodeDialog'
import { AiDialog } from './AiDialog'
import { AiFillPanel } from './AiFillPanel'

type Stage = 'closed' | 'open' | 'code'

/** "Fill with AI". Always shown; the first time, it asks for the access code. */
export function AiFillButton() {
  const [stage, setStage] = useState<Stage>('closed')
  const close = useCallback(() => setStage('closed'), [])
  const needCode = useCallback(() => setStage('code'), [])
  return (
    <>
      <button type="button" onClick={() => setStage('open')}>Fill with AI</button>
      {stage === 'open' && (
        <AiDialog title="Fill with AI" onClose={close} side>
          <AiFillPanel onClose={close} onNeedCode={needCode} />
        </AiDialog>
      )}
      <AccessCodeDialog open={stage === 'code'} onDone={() => setStage('open')} onCancel={close} />
    </>
  )
}
