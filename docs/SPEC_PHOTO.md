# A paper form from a photo — `src/features/photo`

She can open a paper form from a photo. Everything happens on the device: the photo is never
sent anywhere, and no AI call happens when it opens.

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

## Using photo lines
- Tapping an empty photo line shows Type · Sign · Today's date under it (`fill/LineChooser`). Type goes on
  typing; Sign opens Sign aimed at that line (`targetBox` = the line's name; `SignBody` falls back to photo
  fields); Today's date writes today at the line's size. No guessing which line is for signing.
- Fill leaves photo lines out of her details and the AI. On a PDF with only photo lines it says
  "Fill can't read a picture yet. Tap each line to type."

## Limits
- No OCR, so no labels, no Sign here / Use today pills, and checkboxes in a photo are not found.
- A line almost touching a box's bottom edge, or inside a grey shaded band, can be missed.
- The work runs on the main thread: about 1.5 s from Use this to the open page on a fast laptop, likely
  2–4 s on a Chromebook; "Straightening the page…" shows first. Pictures are decoded full size before
  shrinking (memory peaks with very large photos).
- Closing the panel after "Add another page" drops the kept pages without asking.
- A photo-made doc starts unchanged, like any opened PDF; closing it loses the photo.
