// STUB (feat/fill-unknowns-sections): form instructions are built on feat/papers-search-instructions.
// On merge, take that branch's file: it must export instructionsFor with this shape.

/** One passage of the form's instructions, or a note she typed about this form. */
export interface FormInstruction { title: string; text: string; page?: number }

/** The instructions and notes kept for the form with these original bytes. STUB: none yet. */
export const instructionsFor: (formBytes: Uint8Array) => Promise<FormInstruction[]> = async () => []
