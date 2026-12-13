import { useState } from 'react'
import { Button, IconButton } from '../../shared/pdf-ui'
import { loadDetails, saveDetails, type MyDetails } from '../../shared/myDetails'
import { DetailsForm } from './DetailsForm'
import { DETAIL_FIELDS, shownValue, type DetailKey } from './detailFields'

/**
 * The details she typed (My details), as rows marked "You typed this". The pencil
 * opens the form at that box; X clears it. The form adds or changes the rest.
 */
export function DetailsSection() {
  const [d, setD] = useState<MyDetails>(loadDetails)
  const [editing, setEditing] = useState<DetailKey | null>(null)
  const [error, setError] = useState('')
  const reload = () => { setD(loadDetails()); setEditing(null) }
  const clear = (key: DetailKey) => {
    const next = { ...loadDetails(), [key]: '' }
    if (saveDetails(next)) setD(next)
    else setError("That couldn't be saved on this computer. Check that Chrome isn't in guest mode.")
  }

  if (editing) return <DetailsForm focus={editing} onClose={reload} />
  const filled = DETAIL_FIELDS.filter(f => d[f.key].trim())
  return (
    <>
      {filled.length ? (
        <ul className="ph-rows" aria-label="Details you typed">
          {filled.map(f => (
            <li key={f.key}>
              <span><small>{f.label} · You typed this</small>{shownValue(f, d[f.key])}</span>
              <IconButton icon="edit" tone="quiet" label={`Change ${f.label}`} onClick={() => setEditing(f.key)} />
              <IconButton icon="close" tone="quiet" label={`Remove ${f.label}`} onClick={() => clear(f.key)} />
            </li>
          ))}
        </ul>
      ) : <p className="ph-quiet-line">Nothing saved yet. Add your details, or add a paper and read it.</p>}
      {error && <p className="ph-field-error" role="alert">{error}</p>}
      <Button icon="plus" tone="quiet" onClick={() => setEditing('firstName')}>
        {filled.length ? 'Add or change details' : 'Add your details'}
      </Button>
    </>
  )
}
