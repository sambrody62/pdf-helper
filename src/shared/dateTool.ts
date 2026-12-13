const two = (n: number) => String(n).padStart(2, '0')

/** The local date as MM/DD/YYYY. */
export function todayText(now: Date): string {
  return `${two(now.getMonth() + 1)}/${two(now.getDate())}/${now.getFullYear()}`
}
