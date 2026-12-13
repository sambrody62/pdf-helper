import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { Icon } from '../../shared/pdf-ui'
import { useQuestions } from '../../shared/questions/QuestionContext'
import { isSigned, signBoxes } from '../../shared/signDateBoxes'
import type { PageRef } from '../../shared/types'
import { useSignLines } from '../../shared/useFormFields'

interface Props {
  page: PageRef
  size: { width: number; height: number }
}

/**
 * "Sign here" on each of her lines to sign on that has no signature yet. It opens the Sign panel pointed at the
 * line, and it is the box a sign question and the still-empty "Signature" row point to.
 */
export function SignSpots({ page, size }: Props) {
  const { state } = useDoc()
  const { show } = usePanels()
  const { active } = useQuestions()
  const doc = state.doc
  const lines = (useSignLines() ?? []).filter(l => l.source === page.source)
  if (!doc) return null
  const open = signBoxes([], lines).filter(s => !isSigned(s, doc))
  return open.map(s => {
    const asked = s.name === active
    return (
      <button key={s.name} type="button" className="fill-sign" data-field={s.name}
        data-state={asked ? 'review' : doc.laterFields.includes(s.name) ? 'later' : 'empty'}
        aria-describedby={asked ? 'active-question' : undefined} aria-label={`Sign here: ${s.label}`}
        style={{ left: `${s.box.x * size.width}px`, top: `${(s.box.y + s.box.h) * size.height}px` }}
        onClick={() => show({ id: 'sign', targetBox: s.name })}>
        <Icon name="pen" />Sign here
      </button>
    )
  })
}
