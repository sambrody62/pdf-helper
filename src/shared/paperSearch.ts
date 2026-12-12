// STUB (feat/fill-unknowns-sections): the real search lives on feat/papers-search-instructions.
// Same names and shapes as that file, so on merge keep theirs in place of this stub.

export interface SearchPage { title: string; page: number; text: string; docId?: string }

/** A passage for the AI service (/v1/fill `excerpts`). `id` can come back as a box's source. */
export interface Excerpt { id: string; text: string; source: string; page?: number }

/** STUB: finds nothing until the real search is merged. */
export const selectExcerpts: (needs: string[], pages: SearchPage[], hide: (text: string) => string, max?: number) => Excerpt[] = () => []
