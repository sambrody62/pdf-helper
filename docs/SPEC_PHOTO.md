# A paper form from a photo — `src/features/photo`

She can open a paper form from a photo. Everything happens on the device: the photo is never
sent anywhere, and no AI call happens when it opens.

## Ways in
- Open screen: "Take a picture of a paper form" (camera icon) under "Open a PDF".
- ••• → "Take a picture of a paper form" (after Open). Like Open, it asks about unsaved changes first.
- A picture picked with Open, dropped on the window or the Open screen, or handed over by
  "Open with PDF Helper" (the manifest's `file_handlers` take `.jpg`, `.jpeg`, `.png` as well as `.pdf`).
  `isPictureFile` (viewer `openFile.ts`) knows JPG, PNG, WebP and HEIC by their first bytes. HEIC opens only
  where the browser can read it (not Chrome); otherwise she sees "We can't open this picture…".
- All of these show `{id:'photo', file?}` in the edge panel (title "Picture of a paper", widened to 720 px
  like the Sign camera). `PanelHost` is also mounted on the Open screen for this.

## Steps (`PhotoPanel`, `usePhotoSteps`)
1. **Camera** (`PhotoCamera`): "Lay the paper flat and fit it inside the corners." Live camera
   (`src/shared/camera`: `useCamera`, `CameraView`, shared with Sign) with a page-shaped guide.
   Take picture · Choose a picture (its own picture chooser). No camera or a blocked camera gets
   the plain camera messages ending "…open a picture of the paper from your files instead."
2. **Corners** (`CornerEditor`): "Drag the dots to the corners of the paper." The photo with the
   guessed outline; four dots (buttons named "Top left corner…", arrow keys move 1%).
   Use this · Add another page · Retake. "The picture stays on this device."
3. **Straightening the page…** then the PDF opens through the normal `open` action, named
   "<picture name> (photo).pdf" or "Paper form (photo).pdf", and the panel closes.
   "Add another page" straightens and keeps this page, then goes back to the camera ("Page 2. …");
   "Use this" on the last page opens all kept pages as one PDF.

## How the page is made (pure functions, tested on synthetic pictures)
- Photos are capped at 2400 px on the long side (`photoGlue.ts`, the only browser glue).
- **Corners** (`corners.ts`, `straighten.ts guessCorners`): a grey copy at most 480 px long;
  Otsu threshold; the biggest light patch (4-neighbour flood fill); its outline (convex hull of each row's
  ends); four corners = the two outline points furthest apart (a diagonal) plus the point furthest from that
  diagonal on each side, named from the top left. Rejected when the patch covers under 12% of the photo or
  fills under 85% of its four-cornered outline; then the whole photo is used.
- **Flatten** (`homography.ts`): the 3×3 perspective map from the page rectangle to the four corners
  (8×8 solve), bilinear sampling. Page shape = average opposite side lengths, snapped to Letter or Legal
  (upright or on its side) within 8%. Long side at most 2000 px (about 180 dpi on Letter).
- **Whiten** (`levels.ts`): scale so the 90th-percentile brightness (the paper) becomes white; black stays black.
- **Lines** (`lineFinder.ts`): dark = at or under the Otsu level. Each row's nearly solid (85%) dark runs,
  allowing 2 px gaps, at least 1.5% of the width; runs on touching rows join into bars (so a line a few
  pixels off level stays one line). A blank line is 6–90% of the width, at most max(4 px, 0.6% of the
  height) thick on average, not within 2% of an edge, and does not meet an up-and-down line of at least
  2% of the height (box sides, table walls — found by the same scan on the turned mask). The clear room
  over it (up to 4% of the height) must be at least 1.2% of the height, else someone already wrote on it.
- **PDF** (`imagePdf.ts`): pdf-lib, one page per photo, 612 pt on the short side, the JPEG (quality 0.85)
  filling it.

## Lines travel in the PDF (`src/shared/photoLines.ts`)
A photo page has no words, so `readBlanks` would find nothing. The lines found in each photo are kept in
the PDF's info under `PdfHelperPhotoLines` (JSON `{v:1, pages:[[{x1,x2,y,room}]]}`, page fractions).
`readBlanks` reads it (`pdf.getMetadata().info.Custom`) for any page with no words and turns the lines
into drawn lines (`Rule`) with a `size` = half the clear room, 8–12 pt, so typed text sits on the line at
the line's size (`blankTexts` sizes by the box). They are then ordinary blanks: tap to type, Fill,
Send/save, the unsaved guard all work as on Word-made court papers. Saving builds a new PDF, so a saved
copy no longer carries the note (her answers are already drawn on it).

## Decisions and limits
- No OCR: the words near a line can't be read, so photo lines are labelled "Blank 1 on page 1"… (the
  existing label for unlabelled blanks). Fill's AI sees these plain names and the page has no text.
- No "Sign here" / "Use today" offers on photo lines: without the words, the app can't tell a signing or
  date line from any other, and a wrong offer is worse than none. She signs with Sign (drag to place) and
  adds a date by tapping the paper (Chooser → Date).
- Lines inside boxes or tables, and box-style fields, are not blanks (same rule as PDFs). Checkboxes in
  a photo are not found; she can tap the paper for a checkmark.
- The straightening runs on the main thread (about 0.2–1 s); "Straightening the page…" shows first.
- A photo-made doc starts unchanged, like any opened PDF; closing it loses the photo.
