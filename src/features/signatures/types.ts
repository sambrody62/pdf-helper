/** A signature kept on this Chromebook. */
export interface SavedSignature {
  id: string
  name: string
  /** PNG data URL with a see-through background. */
  dataUrl: string
  /** Width / height. */
  aspect: number
  /** ISO date it was added. */
  created: string
}

export type NewSignature = Omit<SavedSignature, 'id'>

/** A finished signature picture, before it has a name. */
export interface SignatureImage {
  dataUrl: string
  aspect: number
}
