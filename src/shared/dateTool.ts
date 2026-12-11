/** Drag data type for the Date button; only a page drop accepts it. */
export const DATE_DRAG_TYPE = 'application/x-pdf-helper-date'

const two = (n: number) => String(n).padStart(2, '0')

/** The local date as MM/DD/YYYY. */
export function todayText(now: Date): string {
  return `${two(now.getMonth() + 1)}/${two(now.getDate())}/${now.getFullYear()}`
}

/** True while the Date button is what's being dragged. */
export function isDateDrag(data: { types: readonly string[] } | null | undefined): boolean {
  return Array.from(data?.types ?? []).includes(DATE_DRAG_TYPE)
}
