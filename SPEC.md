# PDF Helper — build spec

An app for **one non-technical person** to fill in, sign, rearrange, save and email PDFs on her
**Chromebook**. It is a web app she installs from Chrome (an installable PWA).
No accounts. Her files and signatures never leave the Chromebook, except when
she emails a PDF (Gmail) or asks for AI fill (a hosted AI service on
Cloudflare, opened with an access code; her private numbers never leave).

## Who uses it, and how it should feel

- One non-technical person. Wording on screen: short, plain, 5th-grade level.
  "Save", "Sign", "Type text", "Checkmark", "Delete page". Never "overlay",
  "annotation", "AcroForm", "export", "OAuth", "token", "API".
- Big buttons (min 44px tall), 16px+ text, clear focus rings. Works with a
  touchscreen, a trackpad and a keyboard. Chromebook screens are often 1366×768.
- Every error is a plain sentence that says what to do next, shown in the app.
  **Never use `window.alert`, `confirm` or `prompt`.**
- Colours: white background, blue accent `#2563eb`, dark text `#0f172a`,
  soft grey borders `#e2e8f0`. Defined as CSS variables in `src/index.css`.

## Tech

React 19 + TypeScript + Vite 6. pdf.js (`pdfjs-dist`) draws pages and reads
form boxes. `pdf-lib` writes the finished PDF. `docx` writes Word files.
`fflate` zips multi-page pictures. Tests: Vitest + Testing Library (jsdom).
Run `npx vitest run` and `npx tsc -b`.

## House rules (hard)

- **TDD**: write the failing test first, see it fail, then write the code.
- **No file over 300 lines. No function over 50 lines.**
- Code lives by feature in `src/features/<name>/`. A feature **never imports
  another feature**. Shared code is in `src/shared/`. Features talk only
  through `src/shared/` (types, `DocContext`, reducer actions).
- Each feature's public API is its `index.ts`. `App.tsx` imports only those.
- Test with role-based queries (`getByRole`) and `findBy`/`waitFor` for async.
- Things jsdom can't do (canvas drawing, camera, pdf.js rendering): put the
  logic in pure functions that you can test, and keep the browser-only glue thin.

## Shared core (already written — read, don't rewrite)

- `src/shared/types.ts` — `OpenDoc`, `PageRef`, `Overlay`, `Box`, `Tool`, `FormField`.
- `src/shared/docReducer.ts` — every change goes through these actions.
- `src/shared/DocContext.tsx` — `useDoc()` → `{ state, dispatch, pdf }`.
  `pdf` is the pdf.js handle for the ORIGINAL file.
- `src/shared/pdfjs.ts` — `loadPdf`, `renderPage`, `pageAspect` (one shared worker; decoders and fonts served from `<base>pdfjs/`).
- `src/shared/useCanvasRender.ts`, `src/shared/useNearViewport.ts` — draw a page only while it is near the screen.
- `src/shared/overlayForTool.ts` — what a click on a page creates.
- `src/shared/saveFile.ts` — `saveFile(blob, name)`, `fileName(...)`.

### Coordinates (important)

Every `Box` is fractions (0–1) of the page **as pdf.js shows it at scale 1
with no user rotation** (the PDF's own `/Rotate` IS applied), origin top-left.
A user rotation (`PageRef.rotation`, clockwise) turns the page AND everything
on it, like turning a sheet of paper. So overlay boxes never change on rotate.
The viewer draws the unrotated page plus its layers inside one box and turns
that box with CSS.

### DOM convention

Each page's outer element has `id="page-<PageRef.id>"` so the sidebar can
scroll to it with `scrollIntoView`.

## Features and their public API

### viewer — `OpenScreen`, `OpenFileButton`, `PageList`
- `OpenScreen`: shown when no file is open. A big "Open a PDF" button plus
  drag-and-drop. Reads the file, gets the page count with `loadPdf`, then
  `dispatch({type:'open', ...})`. Clear messages for not-a-PDF,
  password-protected and broken files.
- `OpenFileButton`: same thing, small, for the toolbar ("Open").
- `PageList({ renderLayers })`: all pages stacked, scrolling. For each
  `PageRef`, draw the page with `renderPage` into a canvas at the current zoom.
  Put an absolutely positioned layer the same size over it and call
  `renderLayers(page, {width, height})` (CSS px of the unrotated page). Turn the
  whole page box by `page.rotation` (and give it the right outer size so
  rotated pages don't overlap). Zoom: −, +, "Fit width". Only render pages
  near the viewport (IntersectionObserver) so 50-page files stay fast.
- Clicking a page when `state.tool.kind !== 'select'`: turn the click into
  page fractions in the unrotated frame, call `overlayForTool`, dispatch
  `addOverlay`, then set the tool back to `select`. Clicking empty page in
  select mode dispatches `selectOverlay(null)`. Crosshair cursor while a tool
  is active. Esc sets the tool back to select.

### fill — `FillTools`, `FormFieldLayer`, `OverlayLayer`, plus `src/shared/formFields.ts`
- `src/shared/formFields.ts` (fill owns it; AI also uses it):
  `readFormFields(pdf): Promise<FormField[]>` from pdf.js `getAnnotations()`
  (widgets with `fieldName`); boxes converted to page fractions with the page
  viewport. And a hook `useFormFields(): FormField[] | null` in
  `src/shared/useFormFields.ts`.
- Blank lines (`src/shared/readBlanks.ts`): Word-made forms with no real boxes
  have typed underscores (`Case No. ______`) or thin drawn lines instead.
  Each becomes a text `FormField` named `blank:p<source>:<n>@<x>,<y>,<w>,<h>`
  (box in 1/10000 page fractions), labelled by the words left of it, else just
  under it, else just above it. Lines that meet an up-and-down line (tables)
  and blanks under a real box are skipped. `useFormFields` adds them after the
  real boxes; the AI sees them too. `buildPdf` draws their values as text on
  the line (never looks them up as real fields).
- `FormFieldLayer`: real form boxes as real inputs placed over the page —
  text, multi-line text, checkbox, radio, dropdown. Values read/written with
  `setField`. Font scales with zoom.
- `FillTools`: toolbar buttons "Type text", "Checkmark" and "Date" that set the tool
  (highlighted while active). "Date" places today's date (MM/DD/YYYY) as an
  ordinary text box; it can also be dragged onto a page (drag type in
  `src/shared/dateTool.ts`; the viewer's page drop puts it where it lands).
- `OverlayLayer`: draws this page's text boxes, checkmarks and signatures.
  Drag to move (pointer events, works with touch), corner handle to resize
  (signatures keep their shape), × button to delete, Delete/Backspace deletes
  the selected one when not typing. Text boxes are edited in place, grow to fit,
  have A−/A+ for size. A new empty text box gets focus at once; if it is left
  empty and loses focus, remove it.

### signatures — `SignButton`
- Opens a panel: saved signatures (click one → `setTool({kind:'signature',
  dataUrl, aspect})` and close), "Add a signature" with two ways:
  - **Draw**: canvas pad with pointer events (finger, stylus, trackpad), smooth
    lines, "Clear", "Use this".
  - **Camera**: `getUserMedia` (prefer back camera on tablets; any camera is
    fine), live preview with a guide box, "Take picture". Then remove the paper:
    pure function `extractInk(imageData) → ImageData` (grayscale, automatic
    threshold such as Otsu, smooth alpha from darkness so edges aren't jagged,
    ink recoloured to near-black, paper → transparent) and
    `trimToInk(imageData, pad)` → bounding box crop. Show the result on a
    checkered background to keep or retake. Plain messages for "no camera" and
    "camera blocked".
- Saved signatures stored in IndexedDB (raw IDB, small wrapper): name, PNG data
  URL, aspect, created date. Rename and delete (in-app "Are you sure?").
  "Back up my signatures" saves a `.json` file with `saveFile`; "Load a backup"
  reads one back (validated; bad files get a plain message).

### pages — `PageSidebar`
- Thumbnails of `doc.pages` in order (small `renderPage` canvases, rotated).
  Page number under each. Click → scroll the page into view.
- Per page: "Turn" (rotate 90° clockwise), "Delete" (in-app confirm; the last
  page can't be deleted — button disabled with a hint), move up / move down,
  and drag-and-drop reordering. Keyboard reachable.
- Collapsible so small screens have room.

### export — `SaveButton`, plus `src/shared/buildPdf.ts`
- `src/shared/buildPdf.ts` (export owns it; email also uses it):
  `buildPdf(doc: OpenDoc): Promise<Uint8Array>` with pdf-lib:
  1. Load the original bytes (`ignoreEncryption: true`).
  2. Fill real form boxes from `doc.fields` by name (text, checkbox, radio,
     dropdown), update appearances, then flatten. If flattening a field
     throws, skip that field rather than failing the whole file.
  3. Copy pages into a new document in `doc.pages` order (drops deleted ones).
  4. Draw overlays in PDF coordinates, accounting for the page's own `/Rotate`
     and the CropBox origin. Text in Helvetica (fall back gracefully for
     characters it can't encode); checkmark drawn as a vector tick; signatures
     embedded as PNG.
  5. Apply user rotation with `setRotation(degrees(own + user))`.
  Test it by building real PDFs with pdf-lib in the test, then reading the
  result back with pdf-lib (page count, order, rotation, form values or text
  present, image embedded).
- `SaveButton` opens **"Check before saving"**: the finished document drawn
  page by page (build it, then render it with pdf.js), plus a choice:
  PDF / Pictures (PNG) / Pictures (JPG) / Word. "Save" uses `saveFile`.
  Pictures: one file if one page, else a `.zip` (fflate). Word: each page as a
  full-page picture in a `.docx` (`docx` library), page size matched — tell her
  in one line that Word pages are pictures. File names from `fileName`
  (e.g. `lease-filled.pdf`). Show progress for big files.

### email — `EmailButton`
- Opens "Email this PDF": To (several addresses, chips, remembers recent
  addresses in localStorage and suggests them), Subject (defaults to the file
  name), Note, the attachment name and size. Send.
- Gmail with Google Identity Services token flow (load
  `https://accounts.google.com/gsi/client` on demand), scope
  `https://www.googleapis.com/auth/gmail.send` only, client id from
  `import.meta.env.VITE_GOOGLE_CLIENT_ID`. Keep the token in memory; if
  expired, ask again (one click). Pure, tested `buildMimeMessage({to, subject,
  body, filename, pdfBytes})` → base64url RFC 2822 message with the PDF
  attached (UTF-8 subject encoding, CRLF lines, base64 attachment wrapped at
  76). `sendGmail(token, raw)` → POST
  `https://gmail.googleapis.com/gmail/v1/users/me/messages/send`. Plain
  messages for offline, cancelled sign-in, missing client id ("Email isn't set
  up yet"), 401, and attachments over the 25 MB limit. Success says "Sent to …".
- Write `docs/GMAIL_SETUP.md`: steps to make the Google Cloud OAuth client
  (test mode, add her as a test user, JavaScript origins for the hosted
  URL and `http://localhost:5173`), and the "Google hasn't verified this app"
  click-through.

### ai — `AiFillButton`, `FillDetailsButton`, `MyDetailsButton`
- AI fill goes through a **hosted AI service** (Cloudflare Worker, see
  `server/`), so it works on any machine that opens the app. No local helper.
  Base URL from `import.meta.env.VITE_AI_SERVICE_URL`. Every call sends the
  header `X-Access-Code`. Client: `src/shared/aiService.ts` (`fill`, `extract`,
  `research`, `check`, `AiServiceError {code}`).
- `MyDetailsButton`: "My details" — a simple form of her saved info in parts
  (first, middle, last name; street, apartment, city, state, ZIP; phone; email;
  date of birth; free "Other things to know"), stored in localStorage. Details
  saved the old one-line way are read into the parts. Optional private numbers
  (Social Security number, EIN (business tax ID), driver's license number and state) are shown as
  •••-••-1234 with a "Show" button, are never sent to the AI (it gets placeholders like "[SSN]" and "[EIN]"), and say
  "Kept only on this computer. Never sent anywhere." Shown always.
- `FillDetailsButton`: "Fill my details" — no AI, works offline. Matches the
  form's boxes to her saved details with `src/shared/matchDetails.ts` (pure,
  rules from label words and sections), then shows the same tick/edit review
  list as AI fill and "Put these in". Only her own boxes: never sections for an
  employer, landlord, office/court use, spouse, references or emergency
  contacts, a student (on a school form that is usually her child), parts
  marked "if different" or "only if", or a block that repeats over a page
  break (job history); on a two-sided form (Petitioner/Respondent) only the filer block
  before the sides and the block she signs. Her private numbers go only on a
  page where a name box is hers. A number split over part boxes gets the right
  digits in each part (SSN 3-2-4, EIN 2-7, or one digit a box). A page that asks for
  an SSN and an EIN (W-9 Part I) gets neither when she saved both: she picks. A box whose PDF name says a different thing
  than its label ("First name" labelled "Name") is skipped. Prefers missing over wrong. Shown
  always. Score it on the eval cases with `npx tsx eval/details.ts` (no API).
- `AiFillButton`: "Fill with AI". Always in the toolbar. The first time (or
  when the service says the code is wrong) it opens `AccessCodeDialog`
  (`src/shared/`) and then carries on.
  1. Reads the boxes (`readAiFields`: labels, sections, table rows).
  2. Sends `POST /v1/fill` `{ fields, details, facts, answers }`. `details` is
     My details with her private numbers replaced by `"[SSN]"`, `"[EIN]"` and
     `"[Driver's license]"`; `facts` come from `src/shared/factStore.ts`
     (facts read from her papers, and answers she gave before).
  3. Review list: each answer with its box label, page and where it came from
     ("From My details", "From your answer", "From the form's instructions",
     the paper's title, or "From <paper>, page N" for a passage found in her
     papers). Tick, untick, change. Answers the AI was unsure of say "Please
     check this one." The request also carries the form's instructions
     (`instructionsFor(form bytes)`) and the best short passages from her papers
     (`selectExcerpts`, searched on this device for the boxes' words, sections
     and the questions asked), private numbers hidden.
  4. Questions: up to 5 at a time for facts the form needs, grouped by the
     form's sections in reading order (page, then the box's place on the form)
     and shown one section at a time: "Part 2 of 3 · 2 questions", and a quiet
     "Part 1 done" after a part. One part: "N questions left". Each has an
     answer box, "I don't know", "I'll find it later", "Not for me", "What does
     this mean?" (explains what the box asks; never advises what to choose)
     and, only for public facts, "Look it up" (`/v1/research`: the answer with
     its sources and "Looked up online. It can be wrong — check it.", unticked
     until she ticks "Use this answer"). A required choice (a group where exactly
     one must be picked, like W-9 line 3a or Petitioner/Respondent) is never left
     blank in silence: the AI picks it when the facts decide it, else asks, and
     the question's `choices` (2 to 8 options) show as big buttons in place of
     the answer box; the one she taps is her answer. While she is on a question, its box is
     outlined and scrolled into view on the page. "Next" goes to the next part;
     after the last it sends the answers back to `/v1/fill` for more answers and
     the next questions; "That's all" stops. Answers she types are saved as
     facts with source "You told us". "I'll find it later" sends nothing, is not
     asked again in that fill, and gives the box a gentle dashed mark until it
     has an answer; a new fill asks again. The boxes asked about (not "Not for
     me") are kept on the open document (`askedFields`, `laterFields`).
     Before Save or Email, if any of them is still empty: "3 boxes are still
     empty" with each box (tap to go to it), "Go back" and "Save anyway" /
     "Send anyway".
  5. "Put these in": her real private numbers are swapped back in on this
     device, then `setFields`. The AI writes the same placeholder in every part
     of a split box; the device puts the right digits in each part (SSN 3-2-4,
     EIN 2-7, or one digit a box), and drops the parts if her number doesn't fit.
  Plain messages for no access code, the daily limit ("Try again tomorrow"),
  busy, too big, offline and other failures. Only for form boxes; if the PDF
  has none, say "This PDF has no boxes to fill. Use Type text instead."

### documents — `DocumentsButton` ("My documents")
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
  matches, as on boxed forms). Case numbers are left as they are. She ticks, fixes or unticks the
  facts before they are saved. Facts can also be typed in by hand
  ("You told us"), changed and deleted. Deleting a paper asks first and
  deletes its facts.
- Page words: reading a paper also keeps its words page by page on this
  device (store `pages`, database version 2; moving up keeps documents and
  facts). A typed PDF's words come from pdf.js; a scan or photo's from the
  `pages` the service writes out in `/v1/extract` (SSNs as "[SSN on file]").
  A paper read before this says 'Tap "Read it again" so you can search this
  paper.'
- "Search your papers": a search box that finds passages (~600 letters) in
  the kept page words on this device (`src/shared/paperSearch.ts`: folded
  words, rare words count more, words side by side count more), shown with
  the paper's title and page and the words marked. `selectExcerpts` picks up
  to 20 short passages for AI fill, hiding private numbers with a callback.
  `usePaperPages()` gives every kept page with its paper's title.
- Form instructions (`src/shared/FormInstructions.tsx`, `formNotes.ts`):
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
  override the no-guessing or private-number rules.
- Backup: one .json file with papers (base64) and facts; loading it twice
  makes no copies. Page words are not in the backup: "Read it again" makes
  them.
- Access code: `AccessCodeDialog` checks it with `POST /v1/check`, then keeps
  it in localStorage (`pdf-helper.ai-code`). A refused code is forgotten.

## Not in this version
Certified digital signatures, editing the PDF's own text, OCR, cloud storage.
