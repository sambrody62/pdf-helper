import { Icon, MoreMenu, type MenuItem } from '../shared/pdf-ui'

/** Brand, file name and the ••• menu, from the mockup's Header. */
export function Header({ fileName, items }: { fileName?: string; items?: MenuItem[] }) {
  return (
    <header className="ph-header">
      <div className="ph-header__brand"><span className="ph-brand-icon"><Icon name="file" /></span><span>PDF Helper</span></div>
      <div className="ph-header__document">{fileName && <strong>{fileName}</strong>}</div>
      <div className="ph-header__actions">{items && <MoreMenu items={items} />}</div>
    </header>
  )
}
