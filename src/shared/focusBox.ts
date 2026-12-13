const MARK = 'ai-highlight'

/** The box on the paper for a field name: its first widget (a radio group has one per button). */
export const findBox = (name: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-field="${name.replace(/["\\]/g, '\\$&')}"]`)

/** Scroll the form box to the middle of the screen and outline it. Falls back to its page when the box isn't drawn yet. */
export function focusBox(name: string | undefined, pageId: string | undefined): void {
  for (const el of document.querySelectorAll(`.${MARK}`)) el.classList.remove(MARK)
  if (!name) return
  const box = findBox(name)
  if (box) {
    box.classList.add(MARK)
    box.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    return
  }
  if (pageId) document.getElementById(`page-${pageId}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
}
