import { useRef, type CSSProperties, type RefObject } from 'react'
import { useAnchor, type Anchor } from '../shared/anchor/useAnchor'
import { useQuestionZoom } from '../shared/anchor/useZoom'
import { useQuestions } from '../shared/questions/QuestionContext'
import { ActiveQuestion } from '../features/ai'
import { useCoveredTags } from './useCoveredTags'
import { useQuestionFocus } from './useQuestionFocus'

/** Where the card goes, plus its connector (`--pin`, `--reach`); hidden until it has been measured once. */
const styleOf = (a: Anchor | null): CSSProperties => (a
  ? { left: a.left, top: a.top, width: a.width, maxHeight: a.maxHeight, ['--pin' as string]: `${a.pin}px`, ['--reach' as string]: `${a.reach}px` }
  : { visibility: 'hidden' })

/**
 * `#active-question`: the open question's card, pinned beside its box on the paper (inline under it on phones,
 * where the paper zooms in to the box). It lives in the stage, so it scrolls with the paper. Margin tags it
 * would overlap are hidden while it is open.
 */
export function QuestionSlot({ desk, stage }: { desk: RefObject<HTMLElement | null>; stage: RefObject<HTMLElement | null> }) {
  const { active, showing } = useQuestions()
  const card = useRef<HTMLDivElement>(null)
  useQuestionZoom(showing ? active : null, desk)
  const anchor = useAnchor(showing ? active ?? '' : null, { desk, stage, card })
  useQuestionFocus(active, showing, !!anchor, card)
  useCoveredTags(showing ? anchor : null, card)
  if (!showing) return null
  return (
    <div ref={card} id="active-question" className="ph-ask" data-place={anchor?.place} style={styleOf(anchor)}>
      <ActiveQuestion />
    </div>
  )
}
