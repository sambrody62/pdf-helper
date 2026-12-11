import { answerable } from '../../shared/aiFillPrompt'
import type { FieldValues } from '../../shared/types'
import type { AiField } from './describeFields'

/** The local helper running in the Chromebook's Linux space. */
export const HELPER_URL = 'http://localhost:4317'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

const defaultFetch: Fetch = (url, init) => fetch(url, init)

export async function isHelperUp(f: Fetch = defaultFetch): Promise<boolean> {
  try {
    const r = await f(`${HELPER_URL}/health`, { signal: AbortSignal.timeout(3000) })
    return r.ok
  } catch {
    return false
  }
}

const OFF = "The AI helper isn't running. Open the Terminal app, wait 30 seconds, then try again."
const FAILED = "The AI couldn't fill this form right now. Wait a minute and try again."
const TOO_BIG = 'This form is too big for the AI. Fill it in yourself, or use Type text.'

/** An error with a plain message. `canRetry` is false when trying again can't help. */
function plainError(message: string, canRetry = true): Error & { canRetry: boolean } {
  return Object.assign(new Error(message), { canRetry })
}

/** The helper sees each choice by its words only, and never a read-only box (like a total the form works out). */
const forHelper = (fields: AiField[]) =>
  answerable(fields).map(f => (f.options ? { ...f, options: f.options.map(o => o.label) } : f))

/** Known boxes only; a picked choice's words turn back into its saved value. */
function keepKnown(values: unknown, fields: AiField[]): FieldValues {
  const out: FieldValues = {}
  if (!values || typeof values !== 'object') return out
  const byName = new Map(answerable(fields).map(f => [f.name, f]))
  for (const [k, v] of Object.entries(values)) {
    const field = byName.get(k)
    if (!field || (typeof v !== 'string' && typeof v !== 'boolean')) continue
    if (!field.options) out[k] = v
    else {
      const pick = field.options.find(o => o.label === v)
      if (pick) out[k] = pick.value
    }
  }
  return out
}

/** Stops when either signal stops. AbortSignal.any is Chrome 116+, so older Chromebooks get the cancel signal alone. */
function bothSignals(signal: AbortSignal | undefined, timeout: AbortSignal): AbortSignal {
  if (!signal) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal
}

/**
 * Ask the helper for suggested answers. Throws an Error with a plain message.
 * Aborting `signal` cancels the request, and the helper then stops codex.
 */
export async function askForFill(
  fields: AiField[],
  details: Record<string, string>,
  f: Fetch = defaultFetch,
  signal?: AbortSignal,
): Promise<FieldValues> {
  const timeout = AbortSignal.timeout(180_000)
  let r: Response
  try {
    r = await f(`${HELPER_URL}/fill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: forHelper(fields), details }),
      signal: bothSignals(signal, timeout),
    })
  } catch {
    throw plainError(OFF)
  }
  if (r.status === 413) throw plainError(TOO_BIG, false)
  if (!r.ok) throw plainError(FAILED)
  try {
    return keepKnown((await r.json()).values, fields)
  } catch {
    throw plainError(FAILED)
  }
}
