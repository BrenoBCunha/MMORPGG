const paths: Record<string,string> = {
  new:'M5 3h10l4 4v14H5z M14 3v6h5 M9 14h6m-3-3v6',
  open:'M3 18V5h7l2 3h8v3 M3 19l3-8h16l-3 8Z',
  save:'M4 3h13l4 4v14H4Z M8 3v6h8V3 M8 21v-8h9v8',
  undo:'M9 5 3 11l6 6 M3 11h12a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6 M21 11H9a6 6 0 0 0-6 6v2',
  play:'M6 3v18l15-9Z', select:'M4 3l16 10-7 1 4 6-3 2-4-7-4 5Z',
  raise:'M3 19h18M5 13l7-7 7 7M12 6v10',lower:'M3 20h18M5 10l7 7 7-7M12 17V4',
  paint:'M4 17 17 4l3 3L7 20H4Z M14 7l3 3 M12 20h9',
  ramp:'M3 18 20 5v13Z M10 18v-5 M15 18v-9',
  remove:'M3 18 20 5v13Z M3 4l5 5M8 4 3 9',
  layers:'M2 8l10-5 10 5-10 5Z M2 12l10 5 10-5 M2 16l10 5 10-5',
  tree:'M12 2 5 12h3l-5 6h18l-5-6h3Z M12 18v4',
  home:'M2 11 12 3l10 8 M5 9v12h14V9 M10 21v-7h4v7',
  cube:'M12 2 3 7v10l9 5 9-5V7Z M3 7l9 5 9-5 M12 12v10',
  iso:'M2 12 12 5l10 7-10 7Z M7 9l10 6 M17 9 7 15',
  top:'M3 3h18v18H3Z M12 3v18 M3 12h18',
  grid:'M3 3h18v18H3Z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
  block:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M6 6l12 12',
  fit:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) {
  if (!el.title) el.title = el.firstChild?.textContent?.trim() || el.getAttribute('aria-label') || '';
  el.insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[el.dataset.icon!]}"/></svg>`);
}
