/** The box on the paper for a field name: its first widget (a radio group has one per button). */
export const findBox = (name: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-field="${name.replace(/["\\]/g, '\\$&')}"]`)

/** Marks the box she was taken to, until she is taken to another. */
const LANDED = 'data-landed'

/** Scroll the form box to the middle of the screen and mark it. Falls back to its page when the box isn't drawn yet. */
export function focusBox(name: string | undefined, pageId: string | undefined): void {
  if (!name) return
  const box = findBox(name)
  if (box) {
    for (const el of document.querySelectorAll(`[${LANDED}]`)) el.removeAttribute(LANDED)
    box.setAttribute(LANDED, '')
    box.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    return
  }
  if (pageId) document.getElementById(`page-${pageId}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
}

/** The cursor goes into the box on the paper, its words picked so typing replaces them. */
export function editBox(name: string): void {
  const box = findBox(name)
  if (!box) return
  box.scrollIntoView?.({ block: 'center' })
  box.focus()
  if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) box.select()
}
