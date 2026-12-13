# PDF Helper — build spec: AI fill and the You panel

Part of [SPEC.md](../SPEC.md); split out to keep each file under 300 lines.

### ai — `FillProvider` / `useFillSession`, `FillPanel`, `DetailsSection`, `PrivateNumbers`
- `FillProvider` (mounted in `App.tsx` inside the panel provider) holds the one Fill session (`useFill`):
  its step (`idle`, `working`, `code`, `asking`), the form's boxes, the AI session, and her drafts and
  part in the questions, so all of it survives the panel closing. Closing or changing the PDF cancels it.
  `src/app` reads it with `useFillSession()`: the dock's Fill calls `start()` (or, with questions
  waiting, opens the Fill panel) and reads "Filling…" (disabled) while `busy`. `PanelHost` shows
  `FillPanel` for `{id:'fill'}`.
- AI fill goes through a **hosted AI service** (Cloudflare Worker, see
  `server/`), so it works on any machine that opens the app. No local helper.
  Base URL from `import.meta.env.VITE_AI_SERVICE_URL`. Every call sends the
  header `X-Access-Code`. Client: `src/shared/aiService.ts` (`fill`, `extract`,
  `research`, `check`, `AiServiceError {code}`).
- `DetailsSection` (You → Your details): her saved info in parts (first, middle, last name; street,
  apartment, city, state, ZIP; phone; email; date of birth; free "Other things to know"), stored in
  localStorage (`myDetails`). Filled ones show as rows "<label> · You typed this" with a pencil (opens
  `DetailsForm` at that box) and X (clears it); "Add your details" / "Add or change details" opens the
  form. Details saved the old one-line way are read into the parts. Saving the form keeps the private
  numbers saved at that moment.
- `PrivateNumbers` (You → Private numbers): SSN, EIN (business tax ID) and driver's license number
  (+ state) as rows masked to the last 4 with Show/Hide and X, or "Not added" with [+ Add]. Adding
  types into a dotted box (`SecretInput`, with Show) and needs exactly 9 digits for SSN and EIN
  (saved as 123-45-6789 / 12-3456789). Saved only to `myDetails` on this device, never sent to the AI
  (it gets placeholders like "[SSN]" and "[EIN]"): "Kept only on this device. Never sent anywhere."
- **Fill, step 1: her saved details** (`detailRows`), on this device with no AI, so it works offline.
  Matches the form's boxes to her saved details with `src/shared/matchDetails.ts` (pure,
  rules from label words and sections). Only her own boxes: never sections for an
  employer, landlord, office/court use, spouse, references or emergency
  contacts, a student (on a school form that is usually her child), parts
  marked "if different" or "only if", or a block that repeats over a page
  break (job history); on a two-sided form (Petitioner/Respondent) only the filer block
  before the sides and the block she signs. Her private numbers go only on a
  page where a name box is hers. A number split over part boxes gets the right
  digits in each part (SSN 3-2-4, EIN 2-7, or one digit a box). A page that asks for
  an SSN and an EIN (W-9 Part I) gets neither when she saved both: she picks. A box whose PDF name says a different thing
  than its label ("First name" labelled "Name") is skipped. Prefers missing over wrong.
  Boxes left out because they could be someone else's give the two-people warning at the end.
  Score it on the eval cases with `npx tsx eval/details.ts` (no API). Offline (`navigator.onLine`
  false), Fill stops here: "You're offline. Filled what's saved on this device." (warning).
- **Fill, step 2: the AI** (`aiSession`, `fillRun`). With no access code (or a refused one) the
  Fill panel opens at `{id:'fill', step:'code'}` (`AccessCodeStep`); once saved, Fill goes on;
  Cancel closes the panel and keeps what step 1 filled.
  1. Reads the boxes (`readAiFields`: labels, sections, table rows).
  2. Sends `POST /v1/fill` `{ fields, details, facts, answers, instructions, excerpts }`. `details` is
     My details with her private numbers replaced by `"[SSN]"`, `"[EIN]"` and
     `"[Driver's license]"`; `facts` come from `src/shared/factStore.ts`; `instructions` from
     `instructionsFor(form bytes)`; `excerpts` are the best short passages from her papers
     (`selectExcerpts`, searched on this device for the boxes' words, sections and the questions
     asked). Private numbers hidden everywhere. One call per round: the daily limit counts rounds.
  3. Questions open the Fill panel ("N questions to answer, part by part.", plus "N answers to check below." when some wait): up to 5 at a time, grouped by the
     form's sections in reading order and shown one section at a time: "Part 2 of 3 · 2 questions",
     and a quiet "Part 1 done". One part: "N questions left". Each has an
     answer box, "I don't know", "I'll find it later", "Not for me", "What does
     this mean?" (explains what the box asks; never advises what to choose)
     and, only for public facts, "Look it up" (`/v1/research`: the answer with
     its sources and "Looked up online. It can be wrong — check it.", unticked
     until she ticks "Use this answer"). A required choice (a group where exactly
     one must be picked, like W-9 line 3a or Petitioner/Respondent) is never left
     blank in silence: the AI picks it when the facts decide it, else asks, and
     the question's `choices` (2 to 8 options) show as big buttons. While she is on a question, its box is
     outlined and scrolled into view. "Next" goes to the next part;
     after the last it sends the answers back for more answers and
     the next questions; "That's all" stops. Answers she types are saved as
     facts with source "You told us" (`saveReplies`). "I'll find it later" sends nothing, is not
     asked again in that fill, and gives the box a dashed "Later" mark until it
     has an answer. The boxes asked about (not "Not for me") are kept on the open document
     (`askedFields`, `laterFields`) for the still-empty step in Send, which also lists every
     "Check suggestion" box she hasn't kept.
  4. "Add instructions" in the panel opens Instructions and notes in its place; Fill keeps its
     questions and reads the instructions on the next Fill.
- **Where answers go** (`applyRows`, `sureRule.isSure`). Boxes she typed (`typed`), or that already
  have an answer in the document or saved in the PDF, are never touched. Her real private numbers go
  back in on this device; the AI writes the same placeholder in every part of a split box and the
  device puts the right digits in each part (or drops the parts if her number doesn't fit).
  Fill waits for the PDF's saved answers to be read before writing anything; every `fillSure` and
  `suggest` carries the PDF's bytes (`file`) and is ignored once another PDF is open.
  A row is **sure** only when her own data backs it: a step-1 match that isn't a guess (`check`), or
  an AI answer not marked unsure whose source is her details (equals a saved detail or what the AI was
  sent for it, and the box isn't one `matchDetails.othersBoxes` reads as someone else's), her reply
  (equals a reply in this fill, or appears in the answer part of a fact she told us: the words after
  the question's "?"), or a paper (appears word for word in that paper's passage or kept page, on the
  cited page when both know it). From a told fact or a paper the value needs 4+ letters/digits or 2+
  words. A dropdown or radio counts only by its choice's words (never its code) and only when it equals
  a detail or her reply. A value holding [SSN], [EIN] or [Driver's license] always waits. Compared after
  lowercasing, collapsing spaces and trimming end punctuation; number-like values by digits. Sure rows
  write in (`fillSure`, with their `Source`) in page and form order, 220 ms apart (`writeInOrder`; all
  at once with reduced motion), the first brought into view on a Fill's first write, each box wiping in
  (`data-fresh`). Then everything else (instructions or notes as source, guesses, tick boxes, unsure)
  goes to `suggest`: a "Check suggestion" box on the paper (under its box while a panel is open).
- **The Fill panel** (`FillPanel`): the code step; else the working line, the questions, then
  "Check these" (`SuggestionList`): each waiting box with page, suggested words and source, [Use this]
  (`accept`; the keyboard moves to the next row's Use this, else the panel heading) and [Change it]
  (closes the panel and puts the cursor in the box). New questions take the keyboard to their heading
  unless she is typing.
- **One live message** at the end, counting every box still waiting in the document: the warnings
  (offline, two people) stay until dismissed, followed by the check line when boxes wait; else
  "Check N answers we weren’t sure of. They’re marked on the paper." ("It’s" for 1; the panel opens);
  else, when she cancelled the access code, "Filled what’s saved on this device. The AI didn’t fill
  the rest." (or "The AI didn’t fill anything. Press Fill to try again.");
  else "All set. Sign when you're ready." (or "Send it when you're ready." once signed); else
  "Nothing new to fill. Tap the paper to add more." Errors stay with **Try again** when it can help
  (busy, offline mid-run, the PDF still opening or unreadable); the daily limit says "Try again
  tomorrow" with no button. No form boxes: "This PDF has no boxes to fill. Tap the paper to add text."

### documents — `YouPanel` (the You panel)
- `YouPanel({ step?, details, privateNumbers })`, opened from ••• → "You · details & papers", in
  order: search (once a paper exists), "Your details" (the details slot, then every fact as a row
  "<source>" + words with pencil and X: "You told us" or "From <paper>, page N", then "Add a fact"),
  the private numbers slot, "Your papers" (one row each: read / read again, delete with "Are you
  sure?"), [Add a paper] (`step:'addPaper'`: "Add a PDF or photo" and "Take a picture", the privacy
  notes, Back; a good add goes back to the list) and "Backups". Messages go to the live message.
- Her papers (PDFs, photos, camera pictures) saved in IndexedDB
  (`src/shared/factDb.ts`, database `pdf-helper-documents`), never uploaded.
  `src/shared/factStore.ts` holds documents and facts `{id, docId|null, text,
  page?, source, edited}` with change events; `useFactStore`/`useFacts` read
  them; AI fill sends `factsForAi(facts)`.
- "Read this document" sends the paper to the hosted AI service once
  (`POST /v1/extract`, `src/shared/aiService.ts`): a typed PDF as its text
  (pdf.js), a scan or photo as up to 8 JPEG pages ~1200px wide. Her own
  SSN, EIN and driver's license number from My details, written any way
  (dashes, spaces or straight digits), become "[SSN on file]", "[EIN on
  file]" and "[Driver's license on file]", and anyone else's dashed or
  spaced SSN becomes "[SSN on file]", in the text before it is sent, in the
  page words kept and in every fact that comes back
  (`hideOnPaper` in `src/shared/privateNumbers.ts`; also the paper's title in
  the request; a gap of up to 3 spaces, dots or dashes between digits still
  matches, as on boxed forms). Case numbers are left as they are. She sees "Found N things on
  <paper>. Remove any that are wrong." in place of the You panel (blank facts left out; a "label: [… on file]"
  fact shows as the label over "•••• on file", with the lock line), taps X on wrong ones, then [Done] saves the rest. Facts can also be typed in by hand
  ("You told us"), changed and deleted. Deleting a paper asks first and
  deletes its facts.
- Page words: reading a paper also keeps its words page by page on this
  device (store `pages`, database version 2; moving up keeps documents and
  facts). A typed PDF's words come from pdf.js; a scan or photo's from the
  `pages` the service writes out in `/v1/extract` (SSNs as "[SSN on file]").
  A paper read before this says 'Tap "Read it again" so you can search this
  paper.'
- "Search your papers" (top of You; "No matches in your papers." when none): a search box that finds passages (~600 letters) in
  the kept page words on this device (`src/shared/paperSearch.ts`: folded
  words, rare words count more, words side by side count more), shown with
  the paper's title and page and the words marked. `selectExcerpts` picks up
  to 20 short passages for AI fill, hiding private numbers with a callback.
  `usePaperPages()` gives every kept page with its paper's title.
- Form instructions (`src/shared/NotesPanel.tsx`, `useFormNotes.ts`, `formNotes.ts`), ••• → Instructions
  and notes (the Fill panel's "Add instructions" opens this panel in its place). Saved items are
  rows ("Your note", or "From a file · N pages" that opens to its page words) with X; "Add a PDF or
  photo"; "Type a note" + [Add note] → "Your note is added.":
  per form (keyed by SHA-256 of the form's original bytes, store
  `formNotes`), she adds the form's instructions or a letter (PDF or photo,
  read into page words the same way) or types a note. Before a photo is sent
  and before anything is kept, her own SSN, EIN and license number and any
  other SSN are hidden in the title and words (`hideOnPaper`). `instructionsFor(bytes,
  hide)` gives the `/v1/fill` `instructions` passages: notes first, then
  file pages, at most 40, each at most 1500 letters, SSNs hidden by default.
  Typed notes carry `kind: 'note'`; the service sends them in their own
  `<notes>` block as her wishes: followed when the facts allow, and a
  missing fact a note needs (a maiden name) is asked for. Notes never
  override the no-guessing or private-number rules, and questions never ask
  for an SSN, EIN or license number. Form words (labels, sections, options)
  and saved details are fenced like notes, so a PDF can't pose as a note.
  Any 9-digit run or 12-3456789 shape that isn't hers is hidden as "on file".
- Backup: one .json file with papers (base64) and facts; loading it twice
  makes no copies. Page words are not in the backup: "Read it again" makes
  them.
- Access code: `AccessCodeStep` (`src/shared`) checks it with `POST /v1/check`, then keeps
  it in localStorage (`pdf-helper.ai-code`). A refused code is forgotten. Inside panels (reading a paper,
  adding a photo of instructions, Help → Change access code, the Fill panel) the step shows in place.

