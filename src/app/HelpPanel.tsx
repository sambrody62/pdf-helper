import { Icon } from '../shared/pdf-ui'

/** The five Help lines from the mockup, pointing at where each thing is today. */
export function HelpPanel() {
  return (
    <div className="ph-help">
      <p><strong>Fill</strong> writes in what your papers show. If it isn’t sure, it asks you.</p>
      <p><strong>Tap a box</strong> on the paper to type in it. The <strong>•••</strong> button has Pages, and ways to add text, a checkmark, or a date anywhere.</p>
      <p><strong>Not sure?</strong> Tap “I don’t know” or “I’ll find it later.” Send shows what is still empty.</p>
      <p><strong>Sign</strong> adds your signature. <strong>Send</strong> saves your PDF. Its More button has Email, pictures and Word.</p>
      <p><Icon name="lock" /> Private numbers stay on this device.</p>
    </div>
  )
}
