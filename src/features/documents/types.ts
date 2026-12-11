/** Runs a store change; on failure the store shows a plain message and this gives null. */
export type Change = <T>(work: () => Promise<T>) => Promise<T | null>

export type OnMessage = (text: string, isError: boolean) => void
