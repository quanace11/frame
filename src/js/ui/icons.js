/* ========= Icons (bộ icon SVG nét đơn, docs/ui-rules.md mục 8) =========
 *  uiIcon(tên) = <svg> 24×24, nét currentColor dày 1,8, đầu tròn. Dùng chung cho Menu (và các vùng
 *  khác khi chuyển đổi). Icon là hình gốc vẽ bằng đường thẳng/cung đơn giản. Thêm icon: 1 dòng vào UI_ICONS
 *  (chuỗi path "d", nhiều path cách nhau bằng "|"). */
const UI_ICONS = {
  newdoc: 'M6 3h8l4 4v14H6z|M14 3v4h4|M12 11v6|M9 14h6',
  folder: 'M3 6h6l2 2h10v11H3z',
  open: 'M3 6h6l2 2h8v3|M3 19l3-8h16l-3 8z',
  cloud: 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z',
  mail: 'M3 6h18v12H3z|M3 7l9 6 9-6',
  inbox: 'M12 3v10|M8 9l4 4 4-4|M4 14h4l1 3h6l1-3h4v6H4z',
  search: 'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13z|M15.5 15.5L21 21',
  school: 'M2 9l10-5 10 5-10 5z|M6 11v5c3 2 9 2 12 0v-5|M22 9v6',
  disk: 'M4 15h16v5H4z|M4 15l2-10h12l2 10|M16 17.5h.01',
  zipout: 'M12 3v11|M8 10l4 4 4-4|M4 17v3h16v-3',
  undo: 'M9 7L4 12l5 5|M4 12h11a5 5 0 0 1 0 10h-3',
  redo: 'M15 7l5 5-5 5|M20 12H9a5 5 0 0 0 0 10h3',
  broom: 'M14 3l-4 9|M6 12h8l2 9H4z|M8 16v5|M12 16v5',
  vector: 'M5 19C9 5 15 19 19 5|M5 19h.01|M19 5h.01',
  trash: 'M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13',
  onion: 'M8 5h10v14H8z|M5 8v13h10',
  safe: 'M4 4h16v16H4z|M4 9h16|M4 15h16|M9 4v16|M15 4v16',
  full: 'M4 9V4h5|M15 4h5v5|M20 15v5h-5|M9 20H4v-5',
  phone: 'M7 3h10v18H7z|M11 18h2',
  install: 'M12 3v10|M8 9l4 4 4-4|M5 15v5h14v-5',
  image: 'M3 5h18v14H3z|M3 16l5-5 4 4 3-3 6 6|M15 9h.01',
  video: 'M3 6h13v12H3z|M16 10l5-3v10l-5-3',
  scenebg: 'M3 5h18v14H3z|M3 15l6-6 5 5 3-3 4 4',
  logo: 'M4 4h8l8 8-8 8-8-8z|M8 8h.01',
  template: 'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z',
  board: 'M3 4h8v6H3z|M13 4h8v6h-8z|M3 14h8v6H3z|M13 14h8v6h-8z|M11 7h2|M11 17h2',
  film: 'M4 4h16v16H4z|M8 4v16|M16 4v16|M4 8h4|M4 16h4|M16 8h4|M16 16h4',
  parts: 'M9 3h6v5H9z|M8 9h8v7H8z|M5 10l3 1|M19 10l-3 1|M10 16v5|M14 16v5',
  bone: 'M7 17l10-10|M5 15a2 2 0 1 0 4 4|M15 5a2 2 0 1 1 4 4',
  pen: 'M4 20l4-1 11-11-3-3L5 16z|M14 7l3 3',
  wand: 'M4 20L16 8|M15 4v3|M19 8h-3|M18 4l-2 2',
  robot: 'M6 8h12v10H6z|M12 4v4|M9 12h.01|M15 12h.01|M10 15h4',
  key: 'M8 15a4 4 0 1 1 3-6l9 0v3h-2v3h-3v-3h-4a4 4 0 0 1-3 3z',
  play: 'M7 4l12 8-12 8z',
  flag: 'M5 21V4|M5 4h12l-3 4 3 4H5',
  chart: 'M4 20h16|M7 16v-5|M12 16V7|M17 16v-8',
  gif: 'M3 5h18v14H3z|M8 10H6v4h2v-2|M11 10v4|M14 14v-4h3|M14 12h2',
  camera: 'M3 7h4l2-3h6l2 3h4v12H3z|M12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
  help: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z|M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7v.5|M12 17h.01',
  keyboard: 'M3 6h18v12H3z|M7 10h.01|M11 10h.01|M15 10h.01|M7 14h10',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7|M20 4v4h-4',
  rocket: 'M12 3c4 3 5 8 3 13H9C7 11 8 6 12 3z|M9 16l-3 3|M15 16l3 3|M12 9h.01',
  gear: 'M12 15a3 3 0 1 1 0-6 3 3 0 0 1 0 6z|M12 2v3|M12 19v3|M2 12h3|M19 12h3|M5 5l2 2|M17 17l2 2|M5 19l2-2|M17 7l2-2',
};
function uiIcon(name) {
  const d = UI_ICONS[name]; if (!d) return '';
  return `<svg class="uiIco" viewBox="0 0 24 24" aria-hidden="true">${d.split('|').map(p => `<path d="${p}"/>`).join('')}</svg>`;
}
