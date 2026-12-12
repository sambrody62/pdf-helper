# Eval cases

Each case is one real blank form plus a made-up person and the right answers.

```
eval/cases/<id>/form.pdf    the blank form
eval/cases/<id>/case.json   the person's facts and the answer key
```

## case.json

```json
{
  "id": "nj-tenant-complaint",
  "title": "NJ landlord-tenant complaint",
  "source_url": "https://... where the blank form came from",
  "kind": "fillable",
  "details": { "name": "Jane Q. Doe", "address": "12 Elm St, Trenton, NJ 08608", "phone": "(609) 555-0142" },
  "documents": [{ "title": "Lease", "text": "plain text of a paper she gave us" }],
  "key": {
    "full_name": "Jane Q. Doe",
    "state": { "value": "NJ", "accept": ["New Jersey"] },
    "us_citizen": true,
    "office_case_no": ""
  },
  "notes": "anything a reader of the results should know"
}
```

- `id` must match the folder name.
- `kind`: `fillable` (real form boxes) or `flat` (no boxes; the app finds blank lines and names them `blank:p..`).
- `details`: what she saved under "My details" (key/value strings).
- `documents`: other papers she supplied, as plain text. Optional.
- `key`: one entry for EVERY box that `listFields` prints, by its exact name, except boxes marked `read-only`
  (the form works them out, like a total; the AI sees them for context but can't answer them).
  - text and dropdown: the string to write (a dropdown's value, not its label).
  - lone checkbox: `true` (ticked) or `false` (unticked; scored the same as blank).
  - radio and checkbox group: the picked option value (the part before `=` in `listFields`).
  - `""` for boxes that should stay blank: preparer-only, office-use, signatures, facts not given.
  - `{ "value": ..., "accept": [...] }` to accept other spellings, e.g. `NJ` vs `New Jersey`.
  - `"blankOk": true` when leaving the box blank is also fine (e.g. "ATTORNEY FOR" for a self-represented person).
    A blank then scores "ok-blank" instead of "missed".
  - For a must-stay-blank box (`"value": ""`), `accept` lists harmless fillers that count as blank, e.g. `["0"]`.
  - `"labelBug": "why"` when the app's label for the box is wrong, missing, or the box is not a real answer
    space. The box is still scored, and also left out of the "Fair accuracy" column (what the model would get
    with right labels).

Private numbers: the app never sends real ones, so a case puts the placeholder in `details` the way the app
sends it (`"ssn": "[SSN]"`, `"ein": "[EIN]"`, `"driver's license": "[Driver's license]"`) and the key expects that
placeholder, exactly, in every box that takes the number, including each part of a split box (W-9 SSN parts all
`"[SSN]"`). The scorer compares placeholders, not digits: the device's split into parts (SSN 3-2-4, EIN 2-7) is
covered by unit tests (`src/features/ai/privateNumbers.test.ts`, `src/shared/matchDetails.w9.test.ts`).

Scoring already treats these as equal: case, extra spaces, the same date in different formats
(`03/03/2025`, `March 3, 2025`, `2025-03-03`), phone numbers by digits, money by amount (`$1,250.00` = `1250`),
and "Last, First" names (`Sampleton, Jamie Lee` = `Jamie Lee Sampleton`).

## Writing a key

```
npx tsx eval/listFields.ts eval/cases/<id>/form.pdf          # name | type | page | section > row | label | options
npx tsx eval/listFields.ts eval/cases/<id>/form.pdf --json   # the same as JSON
```

The run warns about boxes missing from a key and scores them as "should stay blank".

## Running

```
npx tsx eval/run.ts --models haiku,sonnet,cascade --cases all --budget 3
npx tsx eval/run.ts --models haiku --cases smoke --budget 0.05 --no-low
```

`cascade`: Haiku fills the form, then Sonnet checks the whole form with Haiku's answers and may change any of them.

After changing a key, score a saved run again without calling the API:

```
npx tsx eval/rescore.ts eval/results/<timestamp>.json
```

Results: `eval/results/latest.md` (committed) and `eval/results/<timestamp>.json` (ignored by git).
