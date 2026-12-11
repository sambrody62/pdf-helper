import type { Env } from './env'
import { handle } from './router'

export { GuardObject } from './guardObject'

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env, { fetch: (...a) => fetch(...a), now: Date.now })
  },
} satisfies ExportedHandler<Env>
