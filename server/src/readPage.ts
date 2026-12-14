import { askClaude } from './claude'
import type { Deps, Env } from './env'
import { READ_PAGE_SCHEMA, READ_PAGE_SYSTEM, readPageContent, readPageReply, type ReadPageResult } from './readPagePrompt'
import { readReadPageBody } from './validate'

/** POST /v1/read-page — what each line found in a photo of a paper form is for, plus boxes to tick the app missed. */
export async function readPage(body: unknown, env: Env, deps: Deps): Promise<ReadPageResult> {
  const b = readReadPageBody(body)
  const raw = await askClaude(env, deps, {
    system: READ_PAGE_SYSTEM,
    content: readPageContent(b),
    schema: READ_PAGE_SCHEMA,
    maxTokens: 12000,
    effort: 'medium',
    // A full page picture can be up to ~2,500 tokens, more than the 1,600 the cost guess counts per image.
    images: 2,
  })
  return readPageReply(raw, b)
}

