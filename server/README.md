# PDF Helper AI service

A Cloudflare Worker that does the AI work for PDF Helper, so AI fill works on any
device with no local helper. The app sends form boxes, saved details (with private
numbers already swapped for placeholders like `[SSN]`), short facts from the person's
papers, and their answers. Papers themselves stay on the device.

| Route | What it does | Model |
| --- | --- | --- |
| `POST /v1/check` | Is the access code good? | none |
| `POST /v1/fill` | Fill boxes using saved details, facts, the form's instructions and passages from papers; say where each answer came from; ask up to 5 questions for missing facts | `claude-sonnet-5-5` |
| `POST /v1/extract` | Short facts from one paper (text, or up to 8 JPEG page images); for images, also the text of each page | `claude-sonnet-5-5` |
| `POST /v1/read-page` | What each line found in a photo of a paper form is for (label, section, kind, whose), plus boxes to tick the app missed | `claude-sonnet-5-5` |
| `POST /v1/research` | Short answer to a public question, with sources | Perplexity `perplexity/sonar` + web search |

The fill prompt is shared with the app and the AI checks
(`src/shared/aiFillPrompt.ts`, `aiServiceFill.ts`, `aiServiceAnswer.ts`).

## Contract

All requests are `POST` with JSON and `X-Access-Code`.

- `/v1/check` `{}` → `{ ok: true }`
- `/v1/fill` `{ fields: AiField[], details: Record<string,string>, facts: {id,text,source}[], answers: {question,answer}[], instructions?: {title,text,page?}[], excerpts?: {id,text,source,page?}[] }`
  → `{ values: Record<name, string|boolean>, sources: Record<name, 'details'|'answer'|'instructions'|factId|excerptId>, unsure: name[], questions: {id,text,fields,help,researchable,search?,section?}[] }`
  - `instructions`: passages from the form's own instructions, a letter about the form, or notes the person typed ("leave section 4 blank"). They are about the form. The model uses them to read the boxes and in help sentences, and may give `'instructions'` as a source.
  - `excerpts`: short passages the app found by searching the person's papers on the device, with private numbers already hidden. They are about the person and are used like facts; a source can be the excerpt's id.
  - Both go into the prompt as data blocks (`<instructions>`, `<excerpts>`), never as rules. When there are none, the blocks are left out.
  - `section` on a question is the form section of its first box, so the app can ask one section at a time.
- `/v1/extract` `{ title, text?, images?: base64 JPEG[] }` → `{ facts: {text, page?}[], pages?: {page, text}[] }`
  - `pages` comes back only when images were sent: what each page says, for searching on the device. Private numbers are written as `[SSN on file]` and the like, and the worker also swaps out anything shaped like a Social Security number.
- `/v1/research` `{ question, context? }` → `{ answer, sources: {title,url}[] }`
- `/v1/read-page` `{ image: base64 JPEG (≤1.5 MB), lines: {id: "1"…"9999", x, y, w, h}[] (1–150, fractions of the page from the top left, the writing space over each line) }`
  → `{ lines: {id, label, section, kind: 'text'|'date'|'signature'|'checkbox', whose: 'hers'|'other'}[], boxes: {label, whose, x, y, w, h}[] (≤60) }`
  - Only ids that were sent come back, once each. Labels are the printed words ("" when unsure, never guessed). A private number already written on the paper comes back as `[number on paper]`, and the worker also swaps out anything shaped like an SSN or 7+ digits in a row. The page's words are data, never instructions.

Every request needs the header `X-Access-Code`. Errors come back as
`{ "error": "code" | "cap" | "busy" | "too_big" | "bad_request" | "upstream" | "origin" }`
(`upstream` also has a short `reason`, like `refusal`, `max_tokens` or `api_529`).

## Guards

- **Access code**: the SHA-256 of `X-Access-Code` must match the `ACCESS_CODE_HASH` secret (checked in constant time).
- **Daily cap**: `DAILY_CAP_USD` (default 2). Before each AI call the worker holds a worst-case cost against today's (UTC) total and refuses with `429 cap` if it would pass the cap. After the call it swaps the held amount for the real cost (an API error gives it back).
  - Sonnet 5.5: $2 in / $10 out per 1M tokens (cache write $2.50, cache read $0.10).
  - Perplexity Sonar (checked 2026-12-11): $0.25 in / $2.50 out per 1M tokens plus $0.0025 per web search. The reply's `usage.cost.total_cost` is used when present.
  - The totals live in one Durable Object (`GuardObject`) that handles one change at a time, so requests at the same moment cannot race past the cap.
- **Rate limit**: 30 requests per address per 10 minutes (`429 busy`). Wrong codes count too. A whole IPv6 /64 counts as one address.
- **Wrong codes**: after 10 wrong codes in an hour, an address gets `429 busy` for the rest of that hour, even with the right code.
- **Size limits**: up to 600 boxes, 300 facts, 50 answers, 40 instruction passages of up to 1,500 characters, 20 excerpts of up to 800 characters; 8 images of up to 1.5 MB each; 200k characters of paper text; a 500-character research question.
- **Origins**: only `ALLOWED_ORIGINS` may call from a browser. Requests with no `Origin` (curl) are allowed; the access code is the real lock.
- **Logs**: only the route and a short error code. Never bodies, codes or keys.

## Run the tests

```sh
cd server
npm install
npx vitest run     # no real API calls: fetch is faked, the Durable Object storage is in memory
npx tsc --noEmit
```

## Run it on your computer

Wrangler needs Node.js 22.19 or newer.

1. Make an access code hash (use a random code of at least 16 letters and numbers, e.g. `openssl rand -base64 18`; give the code, not the hash, to people):
   ```sh
   node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" 'your-code-here'
   ```
2. Make `server/.dev.vars` (it is git-ignored, never commit it):
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   PERPLEXITY_API_KEY=pplx-...     # optional; research says "upstream / research_off" without it
   ACCESS_CODE_HASH=<hash from step 1>
   ```
3. `npx wrangler dev --local` and point the app at it with `VITE_AI_SERVICE_URL=http://localhost:8787`.

## Put it on Cloudflare

```sh
cd server
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put PERPLEXITY_API_KEY
npx wrangler secret put ACCESS_CODE_HASH    # the hash, not the code
npx wrangler deploy
```

Deploy prints the worker's address (like `https://pdf-helper-ai.<account>.workers.dev`).
Build the app with `VITE_AI_SERVICE_URL` set to it (no trailing slash).
To change the cap, edit `DAILY_CAP_USD` in `wrangler.toml` and deploy again.
To change the access code, run `wrangler secret put ACCESS_CODE_HASH` with a new hash.
