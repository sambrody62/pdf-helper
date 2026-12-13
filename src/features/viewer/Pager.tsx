import type { RefObject } from 'react'
import { IconButton } from '../../shared/pdf-ui'
import { useCurrentPage } from './useCurrentPage'

interface Props {
  /** The pages in order. */
  pageIds: string[]
  /** The desk, where the pages scroll. */
  scrollRoot: RefObject<HTMLElement | null>
  /** The count was tapped: show (or hide) the Pages panel. */
  onShowPages: (opener: HTMLElement) => void
}

/** "< 1 / 3 >" beside the dock, or "1 page". The count opens Pages; the arrows scroll to the next or previous page. */
export function Pager({ pageIds, scrollRoot, onShowPages }: Props) {
  const index = useCurrentPage(scrollRoot, pageIds)
  const total = pageIds.length
  const single = total === 1
  const go = (i: number) => document.getElementById(`page-${pageIds[i]}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  return (
    <nav className="ph-pager" aria-label="Page navigation" data-single={single || undefined}>
      {!single && <IconButton icon="left" label="Previous page" tone="quiet" disabled={index === 0} onClick={() => go(index - 1)} />}
      <button type="button" className="ph-page-count" aria-label={`Page ${index + 1} of ${total}. Show pages.`}
        onClick={e => onShowPages(e.currentTarget)}>
        {single ? '1 page' : `${index + 1} / ${total}`}
      </button>
      {!single && <IconButton icon="right" label="Next page" tone="quiet" disabled={index === total - 1} onClick={() => go(index + 1)} />}
    </nav>
  )
}
