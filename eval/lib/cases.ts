import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { FillDocument } from '../../src/shared/aiFillPrompt'
import type { AnswerKey } from './score'

/** One test form with the person's facts and the right answers. See eval/cases/README.md. */
export interface EvalCase {
  id: string
  title: string
  source_url: string
  kind: 'fillable' | 'flat'
  details: Record<string, string>
  documents: FillDocument[]
  key: AnswerKey
  notes?: string
  /** Set by the loader. */
  pdfPath: string
}

export const CASES_DIR = new URL('../cases/', import.meta.url).pathname

async function loadCase(id: string): Promise<EvalCase> {
  const dir = join(CASES_DIR, id)
  const c = JSON.parse(await readFile(join(dir, 'case.json'), 'utf8')) as EvalCase
  if (c.id !== id) throw new Error(`case ${id}: id in case.json is "${c.id}"`)
  return { ...c, documents: c.documents ?? [], pdfPath: join(dir, 'form.pdf') }
}

/** Load the named cases, or every folder in eval/cases for "all". */
export async function loadCases(which: string): Promise<EvalCase[]> {
  const entries = await readdir(CASES_DIR, { withFileTypes: true })
  const all = entries.filter(e => e.isDirectory()).map(e => e.name).sort()
  const ids = which === 'all' ? all : which.split(',').map(s => s.trim())
  for (const id of ids) if (!all.includes(id)) throw new Error(`no case folder eval/cases/${id}`)
  return Promise.all(ids.map(loadCase))
}
