// Her answer to "To fill this form, the AI needs to read the picture…": asked once, kept on this
// computer, and asked again after "Ask before reading a picture" in Help.

const KEY = 'pdf-helper.read-pictures'

export type ReadPicturesChoice = 'yes' | 'no'

/** Her saved answer; null when she hasn't answered (or storage is blocked). */
export function readPicturesChoice(): ReadPicturesChoice | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'yes' || v === 'no' ? v : null
  } catch {
    return null
  }
}

/** Keep her answer; null forgets it, so she is asked again. */
export function setReadPicturesChoice(choice: ReadPicturesChoice | null): void {
  try {
    if (choice) localStorage.setItem(KEY, choice)
    else localStorage.removeItem(KEY)
  } catch { /* storage blocked: she is asked again next time */ }
}
