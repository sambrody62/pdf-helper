import { ServiceError, type Deps, type Env } from './env'
import { reserveSpend, settleSpend, SONAR } from './spend'
import { readResearchBody } from './validate'

/**
 * Perplexity ended Sonar Chat Completions on 2026-09-27 (old /chat/completions calls are
 * reformulated; the Agent API rejects model "sonar"). Current form: /v1/agent with
 * model "perplexity/sonar" and the web_search tool.
 */
export const PERPLEXITY_URL = 'https://api.perplexity.ai/v1/agent'
const MAX_OUTPUT = 800
const MAX_SOURCES = 8
/** Generous guess before the call: input, all output, and three searches. */
const WORST_CASE = (2000 * SONAR.input + MAX_OUTPUT * SONAR.output) / 1_000_000 + 3 * SONAR.perSearch

const INSTRUCTIONS = `Answer a question about a public fact someone needs to fill in a form (like which county a city is in, a court's address, or how an office handles a step).
Use plain words a 10-year-old can read, in 2 to 4 short sentences. Give the answer first.
If the sources disagree or you are not sure, say so. Do not give legal advice.`

export interface ResearchResult { answer: string; sources: { title: string; url: string }[] }

type Item = { type?: string; content?: { type?: string; text?: string }[]; results?: { title?: string; url?: string }[] }
type Reply = { output?: Item[]; usage?: { input_tokens?: number; output_tokens?: number; cost?: { total_cost?: number } } }

function hostOf(url: string): string {
  try { return new URL(url).hostname } catch { return url }
}

/** The app shows plain text: drop bold/italic marks and [1]-style citation numbers. */
const plain = (s: string) => s.replace(/\*\*|__/g, '').replace(/\s*\[\d+\]/g, '').trim()

function read(reply: Reply): ResearchResult {
  const items = Array.isArray(reply.output) ? reply.output : []
  const answer = items.filter(i => i.type === 'message')
    .flatMap(i => i.content ?? []).filter(c => c.type === 'output_text').map(c => plain(c.text ?? '')).join('\n').trim()
  if (!answer) throw new ServiceError('upstream', 'no_answer')
  const seen = new Set<string>()
  const sources: ResearchResult['sources'] = []
  for (const r of items.filter(i => i.type === 'search_results').flatMap(i => i.results ?? [])) {
    if (!r.url || !/^https?:\/\//.test(r.url) || seen.has(r.url) || sources.length >= MAX_SOURCES) continue
    seen.add(r.url)
    sources.push({ title: r.title?.trim() || hostOf(r.url), url: r.url })
  }
  return { answer, sources }
}

function costOf(reply: Reply): number {
  const given = reply.usage?.cost?.total_cost
  if (typeof given === 'number' && given >= 0) return given
  const searches = Math.max(1, (reply.output ?? []).filter(i => i.type === 'search_results').length)
  const u = reply.usage ?? {}
  return ((u.input_tokens ?? 0) * SONAR.input + (u.output_tokens ?? 0) * SONAR.output) / 1_000_000 + searches * SONAR.perSearch
}

/** POST /v1/research — a short web-sourced answer. The client sends only the question, never personal facts. */
export async function research(body: unknown, env: Env, deps: Deps): Promise<ResearchResult> {
  const { question, context } = readResearchBody(body)
  if (!env.PERPLEXITY_API_KEY) throw new ServiceError('upstream', 'research_off')
  await reserveSpend(env, deps, WORST_CASE)
  let res: Response
  try {
    res = await deps.fetch(PERPLEXITY_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.PERPLEXITY_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'perplexity/sonar',
        instructions: INSTRUCTIONS,
        input: context ? `${question}\n\nContext: ${context}` : question,
        max_output_tokens: MAX_OUTPUT,
        tools: [{ type: 'web_search' }],
      }),
    })
  } catch {
    throw new ServiceError('upstream', 'research_network')
  }
  if (!res.ok) {
    await settleSpend(env, deps, WORST_CASE, 0)
    throw new ServiceError('upstream', `research_${res.status}`)
  }
  const reply = (await res.json().catch(() => ({}))) as Reply
  await settleSpend(env, deps, WORST_CASE, costOf(reply))
  return read(reply)
}
