/**
 * STUB FOR INTEGRATION. Facts the AI can use (from her papers or her answers),
 * kept on this device. The docs agent's real src/shared/factStore.ts replaces
 * this file; keep listFacts/addFact and the Fact shape the same.
 */
export interface Fact { id: string; text: string; source: string }

const KEY = 'pdf-helper.facts'

function read(): Fact[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

export async function listFacts(): Promise<Fact[]> {
  return read()
}

export async function addFact(text: string, source: string): Promise<Fact> {
  const fact = { id: `fact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, text, source }
  try { localStorage.setItem(KEY, JSON.stringify([...read(), fact])) } catch { /* not saved; still used this time */ }
  return fact
}
