const paths = {
  home: 'M3 10 12 3l9 7v10H3z M9 20v-6h6v6',
  catalog: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  search: 'M15.5 15.5 21 21 M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13Z',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
  photo: 'M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M16 9h.01',
  book: 'M12 5v15 M3 4h5c2 0 4 1 4 3 0-2 2-3 4-3h5v14h-5c-2 0-4 1-4 2 0-1-2-2-4-2H3z',
  arrow: 'M9 6l6 6-6 6',
  back: 'M14 6l-6 6 6 6',
  close: 'M6 6l12 12 M18 6 6 18',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5 M12 8h.01',
  check: 'm4 12 5 5L20 6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
  copy: 'M8 8h12v12H8z M16 5V4H4v12h1',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
  portion: 'M12 3 3 19h18z M7 13h10',
  whole: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 3v18 M3 12h18',
  wrap: 'M7 3h10v18H7z M7 9l10-4 M7 16l10-4',
}
export type Icon = keyof typeof paths
export function icon(name: Icon) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'icon')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}
