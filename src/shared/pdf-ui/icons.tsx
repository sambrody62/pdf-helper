import type { SVGProps } from 'react'

const paths = {
  file: 'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z M13 3v7h7 M8 14h8 M8 17h5',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  pages: 'M8 7h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M16 3H5a2 2 0 0 0-2 2v11 M10 12h7 M10 16h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M9 9a3 3 0 0 1 6 .5c0 2-3 2.5-3 4.5 M12 17h.01',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  mail: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 7l9 6 9-6',
  type: 'M4 7V4h16v3 M12 4v16 M8 20h8',
  check: 'm5 12 4 4L19 6',
  calendar: 'M3 7h18v14H3z M7 3v7 M17 3v7 M3 12h18',
  pen: 'm13 6 5 5 M4 20l4-1 12-12a2 2 0 0 0-3-3L5 16z M13 20h7',
  spark: 'M12 2c.9 6 3 8.1 9 9-6 .9-8.1 3-9 9-.9-6-3-8.1-9-9 6-.9 8.1-3 9-9z M19 15v6 M16 18h6',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  minus: 'M5 12h14',
  plus: 'M5 12h14 M12 5v14',
  fit: 'M8 4H4v4 M16 4h4v4 M4 16v4h4 M20 16v4h-4',
  close: 'm6 6 12 12 M18 6 6 18',
  rotate: 'M3 9a9 9 0 1 1 1 8 M3 3v6h6',
  up: 'm6 15 6-6 6 6',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5',
  lock: 'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3',
  edit: 'm4 20 4-1 12-12-3-3L5 16z M14 7l3 3',
  upload: 'M12 17V4 M7 9l5-5 5 5 M4 16v4h16v-4',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  cursor: 'm4 4 15 9-7 1-3 6z',
  camera: 'M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
} as const

export type IconName = keyof typeof paths

export function Icon({name, ...props}: SVGProps<SVGSVGElement> & {name: IconName}) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d={paths[name]} />
  </svg>
}
