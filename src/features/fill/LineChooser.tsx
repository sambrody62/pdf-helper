import { todayText } from '../../shared/dateTool'
import { usePanels } from '../../shared/panels/PanelContext'
import { Button } from '../../shared/pdf-ui'
import type { FormField } from '../../shared/types'
import './fill.css'

interface Props {
  field: FormField
  size: { width: number; height: number }
  /** "Type": she goes on typing on the line. */
  onType: () => void
  onDate: (date: string) => void
}

/**
 * Under a line found in a photo, while it is empty: Type · Sign · Today's date. The words near a photo line
 * can't be read, so she says what it is for. The buttons carry the line's name, so the box keeps its place
 * while she moves to them with the keyboard; a click doesn't take focus from the line.
 */
export function LineChooser({ field, size, onType, onDate }: Props) {
  const { show } = usePanels()
  const { x, y, h } = field.box
  const keep = { 'data-field': field.name, onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() }
  return (
    <div className="fill-chooser fill-line-chooser" role="group" aria-label="Fill this line"
      style={{ left: `${x * size.width}px`, top: `${(y + h) * size.height + 6}px` }}>
      <Button icon="type" tone="quiet" {...keep} onClick={onType}>Type</Button>
      <Button icon="pen" tone="quiet" {...keep} onClick={() => show({ id: 'sign', targetBox: field.name })}>Sign</Button>
      <Button icon="calendar" tone="quiet" {...keep} onClick={() => onDate(todayText(new Date()))}>Today’s date</Button>
    </div>
  )
}
