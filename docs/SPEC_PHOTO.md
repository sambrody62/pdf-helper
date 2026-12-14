# A paper form from a photo — `src/features/photo`

She can open a paper form from a photo. Making the page happens on the device. To fill it, the AI
reads the straightened page picture, only after she says yes ("Reading the picture" below).

## Ways in
- Open screen: "Take a picture of a paper form" (camera icon) under "Open a PDF".
- ••• → "Take a picture of a paper form" (after Open).
- A picture picked with Open, dropped on the window or the Open screen, or handed over by
  "Open with PDF Helper" (the manifest's `file_handlers` take `.jpg`, `.jpeg`, `.png` as well as `.pdf`).
  `isPictureFile` (viewer `openFile.ts`) knows JPG, PNG, WebP and HEIC by their first bytes. HEIC opens only
  where the browser can read it (not Chrome); otherwise she sees "We can't open this picture…".
- With unsaved changes, these first ask in the Send panel: "Take a new picture?" · Go on anyway (`Leaving`
  `'photo'`). All show `{id:'photo', file?}` in the edge panel (title "Picture of a paper", widened to
  720 px like the Sign camera). `PanelHost` is also mounted on the Open screen for this.

## Steps (`PhotoPanel`, `usePhotoSteps`)
1. **Camera** (`PhotoCamera`): "Lay the paper flat and fit it inside the corners." Live camera
   (`src/shared/camera`: `useCamera`, `CameraView`, shared with Sign) with a page-shaped guide.
   Take picture · Choose a picture (its own picture chooser). No camera or a blocked camera gets
   the plain camera messages ending "…open a picture of the paper from your files instead."
   A picked picture that can't be read shows the message with Take picture · Choose a picture; the camera
   starts only on Take picture.
2. **Corners** (`CornerEditor`): "Drag the dots to the corners of the paper." The photo with the guessed
   outline; four dots (46 px targets with a 22 px dot, buttons named "Top left corner…", arrow keys move 1%;
   24 px room around the photo so a dot never covers the buttons). Use this · Add another page · Retake.
   "The picture stays on this device." Plain messages on this step:
   - corners that can't be a page (`pageLike`: not bulging outward, under 5% of the photo, a side under a
     tenth of it, or longer than 2.5× its width): "Those corners don't look like a page. Drag the dots to the
     paper's corners." The dots are sorted into order first (`orderCorners`), so crossing them is fine;
   - straightening or the PDF failing: "Something went wrong making the page. Try again.";
   - no lines found: "No lines found. Check the corners, or tap the paper to type." A second Use this (same
     corners) goes on without straightening again.
3. **Straightening the page…**, then "Use this" asks the unsaved-changes question at that moment (`askFirst`,
   from `FileActions.askOpen`; she may have typed on the open PDF meanwhile) and opens the PDF through the
   normal `open` action, named "<picture name> (photo).pdf" (the picture she picked, here or with Open) or
   "Paper form (photo).pdf". Leaving the panel (Escape, another panel) while it works opens nothing.
   "Add another page" keeps this page and goes back to the camera ("Page 2. …", "1 page kept.").
- Focus: each step's instruction takes focus; the corners step starts on the first dot. One status line
  (always there, hidden) reads "Opening the picture…" / "Straightening the page…".

## How the page is made (pure functions, tested on synthetic pictures and two real-form photo masks)
- Photos are capped at 2400 px on the long side (`photoGlue.ts`, the only browser glue).
- **Corners** (`corners.ts`, `straighten.ts guessCorners`): a grey copy at most 480 px long;
  Otsu threshold (middle of a tie); the biggest light patch (4-neighbour flood fill); its outline (convex hull
  of each row's ends); four corners = the two outline points furthest apart plus the point furthest from that
  diagonal on each side, named from the top left. Rejected when the patch covers under 12% of the photo or
  fills under 85% of its outline; then the whole photo is used.
- **Flatten** (`homography.ts`): corners trimmed 0.8% toward the middle (no dark edge strip), the 3×3
  perspective map (8×8 solve), bilinear sampling. Page shape = average opposite sides, kept between 1:2 and
  2:1, snapped to Letter or Legal (upright or on its side) within 8%. Long side at most 2000 px.
- **Whiten** (`levels.ts`): scale so the 90th-percentile brightness (the paper) becomes white.
- **Lines** (`lineFinder.ts`): dark = under the Otsu level plus a quarter of the way to the paper (faint grey
  underscores). A pixel is part of a line when 85% of the 9 around it in its row are dark, so a line running
  into its label ("State____Zip") is found without the letters. Stretches of at least 1.5% of the width, 2 px
  gaps allowed, join into bars across touching rows (a line a few pixels off level stays one). A blank line
  is 4–90% of the width, thin (max(4 px, 0.6% of the height) on average), not within 2% of an edge, has no
  print hanging straight under it (letter tops), and is not part of a box: meeting an up-and-down line of
  at least 2% of the height (a side within 2% of the width past its right end, or 0.5% before its left end,
  counts), end to end with bars that do, between two sides at the height where both end (a faded box edge),
  or the top and bottom of a small box with sides (even dotted). The clear room over its middle (up to 4% of
  the height) must be at least 1.2% of the height, else someone already wrote on it.
- **PDF** (`imagePdf.ts`): pdf-lib, one page per photo, 612 pt on the short side, the JPEG (0.85) filling it.

## Lines travel in the PDF (`src/shared/photoLines.ts`)
A photo page has no words, so `readBlanks` would find nothing. The lines found in each photo are kept in the
PDF's info under `PdfHelperPhotoLines` (JSON `{v:1, pages:[[{x1,x2,y,room}] | null]}`, page fractions of the
unturned page; null = not a photo page). `readBlanks` reads it (`pdf.getMetadata().info.Custom`) and, for a
photo page, uses only those lines, placed where the page now shows (a page turned on its side has none),
whatever words are on it; a line her written answers sit on is filled. Each page has one writing size: half
the usual clear room over its lines (median), 8–12 pt; a line with less room gets smaller writing. Photo
blanks are `FormField.photo` and labelled "Blank 1 on page 1"…
`buildPdf` copies the note into the saved copy in her page order (`readPhotoNote`/`writePhotoLines`), so a
saved photo form can be opened again and filled on.

## Reading the picture (`read/`, `src/shared/photoRead*.ts`, `POST /v1/read-page`)
- When a PDF with photo pages nobody read is open (and no panel is up), `useReadOffer` (src/app) opens
  `{id:'read'}` "Read the picture" once per file, with `showIfNone` so it never replaces another panel. It
  waits while one is open (Welcome for a first-time user) and counts as offered only once its own panel
  closes; if Welcome opens over it, it comes back when Welcome closes. Fill on a PDF whose only boxes are unread photo lines does
  the same the first time; after "Not now" it says "Fill can’t read a picture yet. Tap each line to type."
  with a "Read the picture" button.
- `ReadPanel` asks: "To fill this form, the AI needs to read the picture. The picture is sent to our AI
  service to be read. PDF Helper doesn’t keep it. If your Social Security number or other private numbers are already
  written on the paper, cover them before you take the picture." [Read it] [Not now]. The answer is kept
  (`photoReadChoice`, localStorage `pdf-helper.read-pictures`); after a yes, later photo forms are read at
  once (the panel says "Reading the picture…" / "Reading page 1 of 2…"). Help → "Ask before reading a
  picture" forgets it. Not now sends nothing.
- Reading: `pagesToRead` (pdf-lib) finds each photo page still in her document with lines and no reading,
  and the JPEG it holds (at most its first 150 lines are sent; the rest stay unread);
  `pictureToSend` shrinks it to 1400 px and writes each line's number in red over its middle
  (`markLines`, pure pixels: without the numbers the AI labelled lines in page order and drifted when the
  line finder missed a blank); `readPage` sends it with `readRequestLines`. The access code step shows in
  place when needed; errors show the plain service message, Try again, and "You can still tap each line
  to type." Each page's reading is kept at once (`photoRead` action → `OpenDoc.photoRead[source]`, not
  a change of hers), then the panel closes: "The picture is read. Press Fill to fill it in."
- Words from the AI or from a file's note are one line each, at most 200 letters; boxes must sit on the
  page (at most 60).
- Kept in the file: the photo note gains `read: (PageRead | null)[]` (`{lines: (LineRead|null)[]` by the
  page's line order, `boxes}`); `buildPdf` writes this visit's readings (else the file's own) into the saved
  copy in her page order, so a saved photo form is not sent again. Closing without saving drops them.
- Applying it (`readBlanks(pdf, readings)` → `readPhotoPage`): each blank is matched to its photo line
  (same ends and height); a read line gets the printed label (else "Blank N on page M") and section and
  `read: true`; `whose: other` → `theirs` (Fill sends it read-only, her details never go there, no Use
  today offer, and a signature line of theirs is never a Sign here spot, still-empty row or date anchor); her `signature` line becomes a place to sign (`sign:p<page>:<n>`: Sign here, still-empty
  rows); her `date` reads as today's date ("Date signed" when the label alone doesn't), and date lines
  side by side with one label are "Date (part 1)"…; `checkbox` makes it a box to tick. Boxes the AI saw
  become checkbox fields `blank:p<page>:9NN@box` (placed through the page's turn); a tick is drawn as a
  checkmark in the saved copy. Read pages go to Fill like a PDF's blanks.

## Using photo lines
- Tapping an empty photo line nobody read shows Type · Sign · Today's date under it (`fill/LineChooser`).
  Type goes on typing; Sign opens Sign aimed at that line (`targetBox` = the line's name; `SignBody` falls
  back to photo fields); Today's date writes today at the line's size. A read line is typed in like a
  printed form's blank.
- Fill leaves unread photo lines out of her details and the AI.

## Limits
- Until the AI reads a page: no labels, no Sign here / Use today pills, and no checkboxes. A reading is
  only as good as the line finder: a blank it missed has no number and is not read (boxes to tick are).
- A ticked box or a signature in a saved copy is drawn, not text: opened again, the box shows unticked.
- A line almost touching a box's bottom edge, or inside a grey shaded band, can be missed.
- The work runs on the main thread: about 1.5 s from Use this to the open page on a fast laptop, likely
  2–4 s on a Chromebook; "Straightening the page…" shows first. Pictures are decoded full size before
  shrinking (memory peaks with very large photos).
- Closing the panel after "Add another page" drops the kept pages without asking.
- A photo-made doc starts unchanged, like any opened PDF; closing it loses the photo.
