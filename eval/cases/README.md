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
- `key`: one entry for EVERY box that `listFields` prints, by its exact name.
  - text and dropdown: the string to write (a dropdown's value, not its label).
  - lone checkbox: `true` (ticked) or `false` (unticked; scored the same as blank).
  - radio and checkbox group: the picked option value (the part before `=` in `listFields`).
  - `""` for boxes that should stay blank: preparer-only, office-use, signatures, facts not given.
  - `{ "value": ..., "accept": [...] }` to accept other spellings, e.g. `NJ` vs `New Jersey`.

Scoring already treats these as equal: case, extra spaces, the same date in different formats
(`03/03/2025`, `March 3, 2025`, `2025-03-03`), phone numbers by digits, money by amount (`$1,250.00` = `1250`).

## Writing a key

```
npx tsx eval/listFields.ts eval/cases/<id>/form.pdf          # name | type | page | label | options
npx tsx eval/listFields.ts eval/cases/<id>/form.pdf --json   # the same as JSON
```

The run warns about boxes missing from a key and scores them as "should stay blank".

## Running

```
npx tsx eval/run.ts --models haiku,sonnet,cascade --cases all --budget 3
npx tsx eval/run.ts --models haiku --cases smoke --budget 0.05 --no-low
```

Results: `eval/results/latest.md` (committed) and `eval/results/<timestamp>.json` (ignored by git).
