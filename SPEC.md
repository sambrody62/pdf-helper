# PDF Helper — build spec

An app for **one non-technical person** to fill in, sign, rearrange, save and email PDFs on her
**Chromebook**. It is a web app she installs from Chrome (an installable PWA).
No accounts. Her files and signatures never leave the Chromebook, except when
she emails a PDF (Gmail) or asks for AI fill (a hosted AI service on
Cloudflare, opened with an access code; her private numbers never leave).

## Who uses it, and how it should feel

- One non-technical person. Wording on screen: short, plain, 5th-grade level.
  "Save", "Sign", "Add text", "Checkmark", "Delete page". Never "overlay",
  "annotation", "AcroForm", "export", "OAuth", "token", "API".
- Big buttons (min 44px tall), 16px+ text, clear focus rings. Works with a
  touchscreen, a trackpad and a keyboard. Chromebook screens are often 1366×768.
- Every error is a plain sentence that says what to do next, shown in the app.
  **Never use `window.alert`, `confirm` or `prompt`.**
- Look: the paper-first kit in `src/shared/pdf-ui/` (from the mockup; `--ph-*` tokens on `.ph-theme`, the root
  element). Every stylesheet reads the kit tokens; the old names (`--accent`, `--text`, …) and old button look are gone.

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
- Each feature's public API is its `index.ts`. `src/app/` is the composition root (frame, menu, dock,
  the one Escape listener): it and `App.tsx` are the only code that imports more than one feature.
- Test with role-based queries (`getByRole`) and `findBy`/`waitFor` for async.
- Things jsdom can't do (canvas, camera, pdf.js rendering): logic in pure, tested functions; thin browser glue.

## Shared core (already written — read, don't rewrite)

- `src/shared/types.ts` — `OpenDoc`, `PageRef`, `Overlay`, `Box`, `Tool`, `FormField`.
- `src/shared/docReducer.ts` — every change goes through these actions.
- `src/shared/fieldStatus.ts` — `OpenDoc.status[name]` (by field name): `filled` + `Source`, `review` (kept out of `fields`, never saved), `typed` (her hand: `setField(s)`). `fillSure` skips typed or answered boxes; `suggest` doesn't mark the file changed. Later comes only from `laterFields`.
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

- The app's root element has class `ph-theme`; every dialog renders inside it (no portals).
- Frame: `.ph-workspace[data-panel=<open panel id>]` > `header.ph-header` (brand, file name, ••• menu)
  > `main.ph-desk` > `.ph-stage` > the page column; the open edge panel (`aside.ph-edge-panel`,
  `[role=complementary]` named by its title) and the dock (`[role=group][aria-label="Document actions"]`:
  Fill · Sign · Send, in `.ph-controls`, with the page counter to its left) float over it. At 1100 px and wider an open panel gives the
  stage `padding-right: 386px`, so the paper shifts left and refits instead of being covered.
- `main.ph-desk` is the **only** scroll container for the pages. Lazy drawing watches against it.
- Each page's outer element has `id="page-<PageRef.id>"` so the Pages panel and the page counter can
  scroll to it with `scrollIntoView`. Two fingers pinching in on the desk (`src/app/usePinch.ts`,
  over 60 px) show Pages; spreading two fingers is the browser's own zoom (no `touch-action` on the
  desk), and while zoomed in a pinch only zooms back out.

### Panels

One edge panel at a time. `src/shared/panels/types.ts` holds the `PanelRequest` union (what to show
and what to do there): `{id:'pages'}`, `{id:'sign', targetBox?}`, `{id:'help'}`,
`{id:'send', step?: 'email'|'unsaved', ask?: 'open'|'close'}`, `{id:'you', step?: 'addPaper'}`,
`{id:'notes'}`, `{id:'welcome'}`, `{id:'fill', step?: 'code'}`, `{id:'photo', file?}` (docs/SPEC_PHOTO.md).
`src/shared/panels/PanelContext.tsx`: `usePanels()` → `{ panel, show(p, opener?), close(returnFocus = true),
toggle(p, opener?) }`. Showing a panel while one is open replaces it. Closing returns focus to whatever
opened the first panel in the chain (the "More" button for a menu item), or to the first dock button
when that is gone or hidden (the file chooser); `close(false)` leaves focus alone. The kit's `EdgePanel`
takes focus on mount unless a step inside already took it (`autoFocus`). The open panel is the `panel` Escape layer.
`src/app/PanelHost.tsx` puts the feature body inside the kit's `EdgePanel`, keyed by `panel.id` so
focus moves into each new panel. Opened by: Fill (the access code; see docs/SPEC_AI.md), dock Sign (toggles Sign), dock Send (toggles Send),
`requestSave()`, the unsaved-changes question, ••• → Pages, ••• → "Add instructions" (named
"Instructions and notes" once this form has one), ••• → "You · details & papers", ••• → Help, Welcome.
Closing the PDF closes the panel. Help (`src/app/HelpPanel.tsx`) is five short lines saying where
Fill, the ••• tools, Pages, Sign and Send are, and that private numbers stay on the device, then
"Change access code", which shows `AccessCodeStep` inside Help ("Your access code is saved.").
- `you` (title "You"): `YouPanel` from documents, with `DetailsSection` and `PrivateNumbers` from ai passed
  in as slots by `PanelHost` (documents never imports ai). See docs/SPEC_AI.md.
- `notes` (title "Instructions and notes"): `src/shared/NotesPanel.tsx` for the open form's bytes.
- `welcome` (title "Welcome", `src/app/WelcomePanel.tsx`): opened once by `useWelcome` the first time a
  PDF is open, when localStorage `ph-welcomed` is unset (read and written in try/catch; blocked storage
  shows it again) and no details, papers or facts are saved (the flag is set either way). "Add a paper that shows your name and address, like a bill.
  Then they fill in by themselves." [Add a paper] → `{id:'you', step:'addPaper'}`, [Skip] closes.

### Live message

One message for the whole app, in a pill above the dock. `src/shared/notice/NoticeContext.tsx`:
`NoticeProvider` (mounted in `App`) and `useNotice()` → `{ notice, say({text, tone, action?, keep?}), dismiss() }`
(`keep`: the questions' closing "All set…" does not replace it, e.g. "Signature added. Drag it to move it.").
Tones: `success` fades after 6 s (not with a button, e.g. Fill's Undo); every other message stays until the next one,
the X, or its action button (`action: {label, run}`, e.g. "Try again"). Every message that stays has the X.
A new message replaces the old one. `src/shared/pdf-ui/LiveMessage.tsx` draws it: one `role="status"`
and one `role="alert"` region always on the page (empty when quiet); errors go in the alert, the rest in
the status. `Workspace` renders it and clears it when a PDF opens or closes. Typing mistakes stay beside their input.

### Updates (never reload over an open PDF)

`src/main.tsx` registers the service worker (`injectRegister: false`; autoUpdate, `skipWaiting`, `clientsClaim` kept, so offline caching is unchanged) through `src/shared/appUpdate.ts`, passing `onNeedReload` so the plugin never reloads by itself. A new version reloads at once if no PDF is open. With one open it waits:
`useUpdateNotice` (`src/app/useAppUpdate.ts`) says "A new version of PDF Helper is ready." [Update now], which runs `askClose` (asks first when there are unsaved changes); closing the PDF, now or later, reloads.

### Escape

`src/shared/escape/EscapeContext.tsx`: `useEscapeLayer(layer, active, onEscape)`. Layers,
topmost first: `dialog` → `menu` → `chooser` → `panel` → `question` → `tool`; within a layer
the newest wins. `src/app/EscapeRoot.tsx` holds the only listener (on `document`): it runs
the topmost active layer and stops the key. Nothing else listens for Escape on `window` or
`document`; small inline confirms may still stop it in their own `onKeyDown`. Tests that press
Escape render with `renderWithEscape` from `src/shared/escape/testUtils.tsx`.

## Features and their public API

### viewer — `OpenScreen`, `FileHost`, `useFileActions`, `PageList`, `Pager`
- `OpenScreen`: shown when no file is open. A big "Open a PDF" button, "Take a picture of a paper form"
  and drag-and-drop. Reads the file, gets the page count with `loadPdf`, then `dispatch({type:'open', ...})`;
  a JPG/PNG/WebP/HEIC picture (known by its first bytes) goes to the photo panel instead (docs/SPEC_PHOTO.md).
  Clear messages for not-a-PDF-or-picture, password-protected and broken files.
- `FileHost`: always mounted while a PDF is open, outside the menu. Owns the hidden file
  chooser, PDFs dropped on the window and the tab-close guard. With unsaved changes, a picked or
  dropped PDF, or Close PDF, first shows `{id:'send', step:'unsaved', ask}` ("Open a new PDF?" /
  "Close this PDF?" with Save first · Open/Close anyway · Keep working, focus on Keep working;
  Escape = Keep working; `src/app/UnsavedStep.tsx`). `useFileActions()` → `{ pick, takePicture, askClose,
  goAnyway, busy }` (a picture and ••• → "Take a picture of a paper form" ask the same way first); `goAnyway` runs the waiting open or close. `OpenFileButton`/`CloseFileButton` are plain triggers kept for their tests.
- `PageList({ renderLayers, scrollRoot, onBlankTap? })`: all pages stacked; `scrollRoot` is the desk. For each
  `PageRef`, draw the page with `renderPage` into a canvas at the current zoom.
  Put an absolutely positioned layer the same size over it and call
  `renderLayers(page, {width, height})` (CSS px of the unrotated page). Turn the
  whole page box by `page.rotation` (and give it the right outer size so
  rotated pages don't overlap). Zoom (kept in `src/shared/ZoomContext.tsx`: `zoom`, `setZoom`,
  `manualZoom`, so a question can zoom the paper): a small pill (−, size, +, "Fit width") at the top-left of
  the desk; it stays at the desk's left when the zoomed paper scrolls sideways and fades back (`data-recede`: words and
  shadow soften, the pill stays solid) while over the paper (checked on scroll, resize and zoom), as the page counter does beside an open panel (hover or focus brings both back). Fit makes the widest page as wide as the page column but never wider than 712 px,
  and refits when the column resizes (ResizeObserver) unless she picked a size with − or +;
  "Fit width" clears that. Only render pages near the desk's view (IntersectionObserver) so
  50-page files stay fast.
- Clicking a page when `state.tool.kind !== 'select'`: turn the click into
  page fractions in the unrotated frame, call `overlayForTool`, dispatch
  `addOverlay`, then set the tool back to `select`. A tap on bare paper in
  select mode lets go of a selected mark (`selectOverlay(null)`) and does nothing
  else; with nothing selected it calls `onBlankTap({ pageId, x, y })` (page fractions).
  A tap on a box, a mark or anything with a role is not bare paper. Crosshair cursor while
  a tool is active. `ToolHint` (a quiet pill) says "Tap the paper where … goes." with Cancel;
  Esc (the `tool` layer) sets the tool back to select. Only the Sign panel picks a tool now.
- `Pager({ pageIds, scrollRoot, onShowPages })`: "‹ 1 / 3 ›", or "1 page". The count is a button
  "Page X of N. Show pages." (`Workspace` toggles Pages); the arrows scroll to the next or previous
  page. The current page is the `#page-<id>` box showing most inside the desk (`useCurrentPage`:
  IntersectionObserver rooted on the desk, plus a MutationObserver for pages drawn later; ties go
  to the first). Bottom-left of the desk on wide screens, inline left of the dock on phones.

### fill — `Chooser`, `FormFieldLayer`, `OverlayLayer`, plus `src/shared/formFields.ts`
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
  real boxes; the AI sees them too. Lines to sign on are kept apart (`signLines`, `readSignLines`,
  `useSignLines`, `sign:p<source>:<n>`; an arrow ► at a line's start does not hide it; W-9-style room after a
  "Signature…" caption is `signSpaces.ts`, `sign:p<source>:s<n>`). `signDateBoxes.ts`: not hers when a lawyer's or
  employer's ("party or attorney" is hers) or in someone else's section (a line takes the nearest box above's; proof of
  service); a line under the form's own signature box is dropped; a date goes with its nearest place to sign; deleted
  pages are skipped. `SignSpots` puts "Sign here" on each of her found lines not signed yet. `buildPdf` draws their values as text on
  the line (never looks them up as real fields).
- `FormFieldLayer`: real form boxes as real inputs placed over the page —
  text, multi-line text, checkbox, radio, dropdown. Values read/written with
  `setField`. Font scales with zoom; a blank line's text is the line's own size (box height / 1.3,
  as `buildPdf` draws it). A comb text box (`FormField.comb` = its `maxLen`, read from pdf.js)
  spreads one character per printed box and takes no more than that many.
- `data-state`: `review`, else `later`, else `filled`/`empty`. Boxes are see-through (light wash on hover/focus; `data-covers` paper-white over words saved in the PDF). A review box shows the suggestion in blue; typing is a draft until Enter/blur, then `typed` (or `accept` if it matches); Escape puts the suggestion back. Clicking the suggested tick/radio/dropdown choice accepts it. `FieldNote` tags (`tags.ts`) sit in the margin from 901 px (stage keeps 245 px right at 901–1240; `marginTops`); with a panel open, in a 200 px margin from 1356 px (the paper moves left), below that only the focused box's tag shows (`data-active`); else under the box, pushed down past tags in the way (`underTops`): "Check suggestion", dashed "Later · <label>" (no line number, "(optional)" or "(part N)"; one pill per box in parts), and on focus `statusLine`. Both pills, and focusing a review box, call `useQuestions().open(name)`; the box being asked about has no pill, `data-state="review"` and `aria-describedby="active-question"` (a radio group's first button only).
- `#active-question.ph-ask` (`src/app/QuestionSlot.tsx`) holds the open card in the stage. `useAnchor` (`src/shared/anchor`) places it: the right margin beside the paper (272–360 px wide), else right of the box, left, below, above; inline 8 px under the box at 620 px or narrower; always above the dock. A connector (`--pin`, `--reach`) runs only through blank margin, reaching the box only when it ends within 7% of the paper's edge. It measures again on desk scroll, resize, visualViewport, a ResizeObserver (zoom, turning, help opening) and 380 ms after opening. `data-asking` on the workspace moves the paper 200 px left from 1241 px. On phones `useQuestionZoom` zooms the paper 1.5–2.4× to the box (22% from the top) and restores the size on close; on wide screens it scrolls a box outside the visible desk in (30% from the top). Opening help scrolls only on phones, so the card ends above the live message and dock. Margin tags the card would overlap get `data-covered` (hidden; `useCoveredTags`). Focus moves into the card 60 ms after it is placed, unless she is typing in any box (`useQuestionFocus`); after Use this it lands on the next card's Use this, and when the last card goes it returns to that box. Focus rings show only for the keyboard (`:focus-visible`, the kit's 2 px ring); a heading or panel focused as a landing spot shows none; Escape (the `question` layer) closes it back to its box.
- "Use today · MM/DD/YYYY" (`UseTodayPill`; "Use today" on phones) sits under each empty text box
  whose label reads as today (`detailKinds.readLabel(label).kind === 'today'`) and fills it. A date in
  three parts ("Date (part 1/2/3)") gets one pill under part 1 that fills month, day and year (`dateOffers`). It keeps to each box's
  `FormField.maxLength` (pdf.js `maxLen`): a 2-digit year part gets "26"; a single box too short for
  slashes gets digits only (MMDDYYYY, then MMDDYY).
- `Chooser({ spot, page, size, onClose })`: `Workspace` shows it at a blank tap; a second blank
  tap closes it. "Add text / Checkmark / Date" call `overlayForTool` and `addOverlay` (the new mark is
  selected, so new text gets focus). Opens right and below, flips left past x .62 and up past y .82
  (as the spot shows on a turned page), stacks on phones. It is the `chooser` Escape layer.
  Text or a date placed on a blank line takes that line's letter size and sits on it.
- `OverlayLayer`: draws this page's text boxes, checkmarks and signatures.
  Drag to move (pointer events, works with touch; text has a grip), corner handle to resize
  (signatures keep their shape), a round 32 px × (44 px to tap) to delete (a mark near the page's
  right edge puts its × and A−/A+ on its left), Delete/Backspace deletes
  the selected one when not typing. Text boxes are edited in place, grow to fit,
  have A−/A+ for size. A new empty text box gets focus at once; if it is left
  empty and loses focus, remove it.

### signatures — `SignBody`
- `SignBody({ targetBox? })`, the Sign panel's body (dock Sign). No window or Escape of its own.
  Saved signatures (click one → `setTool({kind:'signature', dataUrl, aspect})` and close the panel; with `targetBox`
  it goes on that line instead, `signatureOnBox`, and says "Signature added. Drag it to move it."),
  "Add a signature" with three ways (the camera view widens the panel to `--sig-wide`, 720 px capped at 100vw − 580 px from 1100 px, with the stage and dock moved left of it):
  - **Draw**: canvas pad with pointer events (finger, stylus, trackpad), smooth lines, "Clear", "Use this".
  - **Type your name**: name box focused, prefilled with My details' first + last name (`cleanName`: NFC, trimmed, spaces squeezed). Exactly
    3 bundled SIL OFL fonts (`typedStyles`: Fancy = Great Vibes, Neat = Dancing Script, Casual = Caveat), one `fonts/<id>-<subset>.woff2` per
    letter set (latin, latin-ext, + vietnamese/cyrillic where present; ranges in `fontRanges`; `OFL-*.txt`; precached), stacked buttons for each
    style that `canWrite` every letter (else "We can't write some of these letters. Please draw it."; last pick marked). Tap (aria-busy) →
    `drawTypedName`: `fonts.load` + per-letter stand-in width check, else no picture; 160 px, trimmed PNG, saved like a drawn one. Plus the warning.
  - **Camera**: `getUserMedia` (prefer back camera on tablets; any camera is fine), live preview with a guide box, "Take picture".
    Then remove the paper: pure `extractInk(imageData) → ImageData` (grayscale, automatic threshold such as Otsu, smooth alpha from
    darkness, ink → near-black, paper → clear), `trimToInk` crop; checkered preview to keep or retake; "no camera"/"blocked" messages.
- Saved signatures stored in IndexedDB (raw IDB, small wrapper): name, PNG data URL, aspect, created date. Rename and delete
  (in-app "Are you sure?"). "Back up my signatures" saves a `.json` file with `saveFile`; "Load a backup" reads one back (validated).

### pages — `PagesPanel`
- The Pages panel's body (••• → Pages; starts closed), after the mockup's Pages panel. The kit's
  `PageTile`s in rows of three, one per page in `doc.pages` order (small `renderPage` canvases,
  rotated, drawn when near the panel's scroll view), "Page N" under each. Page 1 starts picked
  (`aria-current="page"`). Tapping a tile picks it and scrolls that page into view; the panel stays
  open, so on a narrow screen she closes it to see the page.
- One row of buttons for the picked page: "Turn" (rotate 90° clockwise), move up, move down, then
  "Delete" last (in-app confirm; the last page can't be deleted — button disabled with a hint).
  Drag a tile onto another to reorder (right half = after it). After a delete, the page that took
  its place is picked and has focus. Keyboard reachable. Every control at least 44 px.

### export — `SendPanel`, plus `src/shared/buildPdf.ts`
- `src/shared/buildPdf.ts` (export owns it; email also uses it):
  `buildPdf(doc: OpenDoc): Promise<Uint8Array>` with pdf-lib:
  1. Load the original bytes (`ignoreEncryption: true`). A file locked with
     no open password (e.g. CA court forms, AES-256) is first unlocked by
     `unlockPdf` (lazy-loaded `@cantoo/pdf-lib`), since pdf-lib 1.17 can't
     read its encrypted object streams. `buildPdf.samples.test.ts` builds
     every `eval/cases/*/form.pdf`.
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
- `SendPanel({ emailAction })`, the Send panel's body (dock Send, `requestSave()`, "Save first").
  "Save a copy of this form as a PDF. It looks just like the paper, filled in." **[Save PDF]** is
  greyed and reads "Getting it ready…" until the finished PDF is built (`useBuiltPdf`, rebuilt on
  every change); the click calls `useSaving.save` with no `await` first, so Chrome's "Save as" window
  opens on the click ("Saving…" / "Making page N of M…" while it works). **[More]** (`aria-expanded`)
  lists Email PDF (the `emailAction` slot), Save as PNG, Save as JPG, Save as Word and See it first
  (the finished pages drawn in the panel, with Back); the save buttons follow the same ready rule.
  Pictures: one file if one page, else a `.zip` (fflate). Word: each page as a full-page picture in
  a `.docx`, page size matched. File names from `fileName` (e.g. `lease-filled.pdf`).
- Before any save or Email PDF, empty asked/later boxes, suggestions not yet kept, and her unsigned signature places
  and empty date boxes on a page she signs (`signDateBoxes.ts`, rows "Signature"/"Date", ", page N" when repeated) show
  the still-empty step (`StillEmptyStep.tsx`, `useStillEmpty`): "N boxes are still empty." / "Tap one to fill it in.
  Or save it as it is.", one row per box ("· you said later", "· check suggestion"), [Save anyway]/[Send anyway] (focused) and
  [Back]. Tapping a row closes the panel and puts the cursor in that box.
- A finished save says "PDF saved." ("Pictures saved.", "Word file saved.") in the live message,
  keeps the panel open and marks the document saved (`markSaved` carries the saved doc; changes
  made during the save stay unsaved). A failed save shows "Couldn’t save the PDF. Try again." in the
  panel (quiet) and as an error in the live message, whose Try again opens Send so the next save has
  her latest changes. Each time the choices show, focus goes to Save PDF (the panel while it waits).

### email — `EmailBody`
- `EmailBody({ onBack })`, the Send panel at `step:'email'` (Send → More → Email PDF, after the
  still-empty step): "Email this PDF": To (several addresses, chips, remembers recent
  addresses in localStorage and suggests them), Subject (defaults to the file
  name), Note, the attachment name and size, [Send email] and [Back]. A sent email says
  "Sent to …" in the live message and goes back to the Send choices. A failed send shows its plain
  message as a live-message error, with Try again unless trying again can't help (too big, not set
  up, no PDF).
- Gmail with Google Identity Services token flow (load `https://accounts.google.com/gsi/client` on demand), scope
  `https://www.googleapis.com/auth/gmail.send` only, client id from `import.meta.env.VITE_GOOGLE_CLIENT_ID`. Keep
  the token in memory; if expired, ask again (one click). Pure, tested `buildMimeMessage({to, subject, body,
  filename, pdfBytes})` → base64url RFC 2822 message with the PDF attached (UTF-8 subject encoding, CRLF lines,
  base64 attachment wrapped at 76). `sendGmail(token, raw)` → POST
  `https://gmail.googleapis.com/gmail/v1/users/me/messages/send`. Plain messages for offline, cancelled sign-in,
  missing client id ("Email isn't set up yet"), 401, and attachments over the 25 MB limit.
- Write `docs/GMAIL_SETUP.md`: steps to make the Google Cloud OAuth client (test mode, add her as a
  test user, JavaScript origins for the hosted URL and `http://localhost:5173`), and the "Google hasn't verified this app" click-through.

### ai, documents and photo
See [docs/SPEC_AI.md](docs/SPEC_AI.md): `FillProvider`, `FillPanel`, `DetailsSection`, `PrivateNumbers` and `YouPanel`.
A paper form from a photo (`PhotoPanel`): [docs/SPEC_PHOTO.md](docs/SPEC_PHOTO.md).
## Not in this version
Certified digital signatures, editing the PDF's own text, OCR, cloud storage.
