import { useEffect, useRef } from 'react'

const lost = () => !document.activeElement || document.activeElement === document.body
const find = (selector: string) => document.querySelector<HTMLElement>(selector)

/**
 * Keeps keyboard focus on something real when the thing that had it goes away:
 * a picked tool puts it on the hint's Cancel, ending the tool puts it on More,
 * and closing the PDF puts it on "Open a PDF". Focus that is already somewhere is left alone.
 */
export function useFocusRescue(toolOn: boolean, hasDoc: boolean) {
  const hadDoc = useRef(hasDoc)

  useEffect(() => {
    if (!lost()) return
    const target = toolOn ? find('.tool-hint button') ?? find('.ph-menu-trigger') : find('.ph-menu-trigger')
    target?.focus()
  }, [toolOn])

  useEffect(() => {
    const closed = hadDoc.current && !hasDoc
    hadDoc.current = hasDoc
    if (closed && lost()) find('.open-screen button.primary')?.focus()
  }, [hasDoc])
}
