import type { SaveFormat } from './outputs'
import './export.css'

const CHOICES: { value: SaveFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'png', label: 'Pictures (PNG)' },
  { value: 'jpg', label: 'Pictures (JPG)' },
  { value: 'docx', label: 'Word' },
]

const NOTES: Record<SaveFormat, string> = {
  pdf: 'Best for sending and printing.',
  png: 'One picture for each page. More than one page comes in a zip folder.',
  jpg: 'Smaller pictures. More than one page comes in a zip folder.',
  docx: 'In Word, each page is a picture. You can’t change the words.',
}

interface Props {
  value: SaveFormat
  onChange: (f: SaveFormat) => void
  disabled: boolean
}

export function FormatChoice({ value, onChange, disabled }: Props) {
  return (
    <fieldset className="export-formats" disabled={disabled}>
      <legend>Save as</legend>
      {CHOICES.map(c => (
        <label key={c.value} className="export-format">
          <input
            type="radio"
            name="save-format"
            value={c.value}
            checked={value === c.value}
            onChange={() => onChange(c.value)}
          />
          {c.label}
        </label>
      ))}
      <p className="export-note">{NOTES[value]}</p>
    </fieldset>
  )
}
